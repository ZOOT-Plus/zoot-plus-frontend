import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement, type PropsWithChildren } from 'react'
import { SWRConfig } from 'swr'
import { afterEach, expect, it, vi } from 'vitest'

import { authAtom } from 'store/auth'
import { NetworkError } from 'utils/error'
import { useOperations, useRefreshOperations } from './operation'

afterEach(() => {
  cleanup()
  getDefaultStore().set(authAtom, {})
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function wrapper({ children }: PropsWithChildren) {
  return createElement(SWRConfig, { value: { provider: () => new Map(), shouldRetryOnError: false } }, children)
}

function stalledFetch(_url: RequestInfo | URL, init?: RequestInit) {
  return new Promise<Response>((_, reject) => {
    init?.signal?.throwIfAborted()
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true })
  })
}

const emptyPage = () => Response.json({ status_code: 200, data: { data: [], total: 0, has_next: false } })

it('times out stalled ID queries and gives the next queued query a fresh timeout', async () => {
  const controller = new AbortController()
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
  const fetchMock = vi.fn(stalledFetch)
  vi.stubGlobal('fetch', fetchMock)
  const queries = [1, 2, 3, 4].map((id) => renderHook(() => useOperations({ operationIds: [id] }), { wrapper }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
  expect(timeout).toHaveBeenCalledTimes(3)
  expect(timeout).toHaveBeenCalledWith(30_000)
  expect(fetchMock.mock.calls.every(([, init]) => init?.signal === controller.signal)).toBe(true)

  const next = new AbortController()
  timeout.mockReturnValue(next.signal)
  fetchMock.mockResolvedValueOnce(emptyPage())
  await act(async () => controller.abort())
  expect(fetchMock).toHaveBeenCalledTimes(4)
  expect(fetchMock.mock.calls[3][1]?.signal).toBe(next.signal)
  for (const query of queries.slice(0, 3)) expect(query.result.current.error).toBeInstanceOf(NetworkError)
  expect(queries[3].result.current.isLoading).toBe(false)
  expect(queries[3].result.current.error).toBeUndefined()
})

it.each(['fetch', 'body'])('handles a token refresh timeout during %s without signing out', async (stage) => {
  getDefaultStore().set(authAtom, {
    token: 'expired',
    refreshToken: 'refresh',
    refreshTokenValidBefore: new Date(Date.now() + 60_000).toISOString(),
  })
  const refresh = new AbortController()
  vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(new AbortController().signal).mockReturnValueOnce(refresh.signal)
  const fetchMock = vi
    .fn(stalledFetch)
    .mockImplementationOnce((url, init) => {
      if (stage === 'fetch') return stalledFetch(url, init)
      const response = emptyPage()
      vi.spyOn(response, 'clone').mockReturnValue(response)
      vi.spyOn(response, 'json').mockImplementation(() => stalledFetch(url, init))
      return Promise.resolve(response)
    })
    .mockResolvedValueOnce(emptyPage())
  vi.stubGlobal('fetch', fetchMock)
  const { result } = renderHook(() => useOperations({ operationIds: [1] }), { wrapper })
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
  expect(fetchMock.mock.calls[0][1]?.signal).toBe(refresh.signal)
  await act(async () => refresh.abort(new DOMException('Timed out', 'TimeoutError')))
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(getDefaultStore().get(authAtom)).toMatchObject({ refreshToken: 'refresh' })
  expect(result.current.isLoading).toBe(false)
  expect(result.current.error).toBeUndefined()
})

it('drops inactive private lists after a write without refetching the public list', async () => {
  const query = vi.fn(async () => emptyPage())
  vi.stubGlobal('fetch', query)
  const { result, rerender } = renderHook(
    (disabled: boolean) => {
      useOperations({ uploaderId: 'me', disabled })
      useOperations({})
      return useRefreshOperations()
    },
    { initialProps: false, wrapper },
  )
  await waitFor(() => expect(query).toHaveBeenCalledTimes(2))
  rerender(true)
  await act(async () => result.current('mine'))
  expect(query).toHaveBeenCalledTimes(2)
  rerender(false)
  await waitFor(() => expect(query).toHaveBeenCalledTimes(3))
  expect(query).toHaveBeenLastCalledWith(
    expect.stringContaining('uploaderId=me'),
    expect.objectContaining({ cache: 'no-cache' }),
  )
})

it('requests only the next page on append and still refreshes existing pages explicitly', async () => {
  const pages: string[] = []
  vi.stubGlobal('fetch', (url: string) => {
    const page = new URL(url, 'http://localhost').searchParams.get('page')!
    pages.push(page)
    return Promise.resolve(
      Response.json({
        status_code: 200,
        data: { data: [], total: 2, has_next: page === '1' },
      }),
    )
  })
  const { result } = renderHook(() => useOperations({ limit: 1 }), { wrapper })
  await waitFor(() => expect(result.current.total).toBe(2))
  await act(async () => {
    await result.current.setSize(2)
  })
  expect(pages).toEqual(['1', '2'])
  await act(async () => {
    await result.current.mutate()
  })
  expect(pages).toEqual(['1', '2', '1', '2'])
})

it('refreshes a revisited list after the deduplication window', async () => {
  const query = vi.fn(async () => emptyPage())
  vi.stubGlobal('fetch', query)
  const cache = new Map()
  const visit = () =>
    renderHook(() => useOperations({ uploaderId: 'me' }), {
      wrapper: ({ children }) =>
        createElement(SWRConfig, { value: { provider: () => cache, dedupingInterval: 0 } }, children),
    })
  const first = visit()
  await waitFor(() => expect(first.result.current.isValidating).toBe(false))
  first.unmount()
  visit()
  await waitFor(() => expect(query).toHaveBeenCalledTimes(2))
})
