import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { SWRConfig } from 'swr'
import { afterEach, expect, it, vi } from 'vitest'

import { recommendationParams } from '../models/recommendation'
import { NetworkError } from '../utils/error'
import { useRecommendations } from './recommendation'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const initial = recommendationParams(new URLSearchParams())

function wrapper({ children }: PropsWithChildren) {
  return createElement(
    SWRConfig,
    {
      value: {
        provider: () => new Map(),
        shouldRetryOnError: false,
        dedupingInterval: 0,
        revalidateOnFocus: false,
      },
    },
    children,
  )
}

function response(activities: string[], stages: { id: string; name: string }[] = []) {
  return Response.json({
    status_code: 200,
    data: {
      generated_at: '2026-10-15T12:00:00',
      algorithm_version: 1,
      operation_count: 0,
      family_count: 0,
      invalid_count: 0,
      categories: ['主题曲', '活动关卡'],
      activities,
      stages,
      recommendations: [],
    },
  })
}

it('tracks activity ownership through failed requests, cached categories, and late responses', async () => {
  let resolveCached!: (response: Response) => void
  let resolveCategory!: (response: Response) => void
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(response(['第一章']))
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementationOnce(() => new Promise<Response>((resolve) => (resolveCached = resolve)))
    .mockImplementationOnce(() => new Promise<Response>((resolve) => (resolveCategory = resolve)))
  vi.stubGlobal('fetch', fetchMock)
  const { result, rerender } = renderHook((category: string) => useRecommendations({ ...initial, category }), {
    initialProps: '主题曲',
    wrapper,
  })
  await waitFor(() => expect(result.current.activities).toEqual(['第一章']))

  rerender('活动关卡')
  expect(result.current.data?.activities).toEqual(['第一章'])
  expect(result.current.activities).toBeUndefined()
  await waitFor(() => expect(result.current.error).toBeInstanceOf(NetworkError))
  expect(result.current.isLoading).toBe(false)
  expect(result.current.activities).toBeUndefined()

  rerender('主题曲')
  expect(result.current.activities).toEqual(['第一章'])
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
  expect(result.current.isValidating).toBe(true)

  rerender('活动关卡')
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4))
  await act(async () => resolveCached(response(['第一章', '第二章'])))
  expect(result.current.activities).toBeUndefined()
  await act(async () => resolveCategory(response(['新活动'])))
  await waitFor(() => expect(result.current.activities).toEqual(['新活动']))
})

it('keeps previous results but only offers choices belonging to the current catalog filters', async () => {
  const stages = [{ id: 's1', name: 'EV-1' }]
  const activities = ['新活动']
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(response(activities, stages))
      .mockImplementation(() => new Promise(() => {})),
  )
  const { result, rerender } = renderHook(useRecommendations, { initialProps: initial, wrapper })
  await waitFor(() => expect(result.current.activities).toEqual(activities))
  for (const change of [
    { scope: 'PERMANENT' as const },
    { days: 90 },
    { includeClosed: true },
    { minOperationCount: 5 },
    { category: '主题曲' },
  ]) {
    rerender({ ...initial, ...change })
    expect(result.current.data?.stages).toEqual(stages)
    expect(result.current.activities).toBeUndefined()
    expect(result.current.stages).toBeUndefined()
  }
  rerender({ ...initial, activity: '新活动' })
  expect(result.current.activities).toEqual(activities)
  expect(result.current.stages).toBeUndefined()
  rerender({ ...initial, stageId: 's1', coverage: 0.9 })
  expect(result.current.stages).toEqual(stages)
})

it('aborts a stalled request with a 30-second timeout and allows retrying', async () => {
  const controller = new AbortController()
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(controller.signal)
  const fetchMock = vi.fn(
    (_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true })
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  const { result } = renderHook(useRecommendations, { initialProps: initial, wrapper })

  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
  expect(timeout).toHaveBeenCalledWith(30_000)
  expect(result.current.isLoading).toBe(true)
  expect(result.current.error).toBeUndefined()

  act(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')))
  await waitFor(() => expect(result.current.error).toBeInstanceOf(NetworkError))
  expect(result.current.isLoading).toBe(false)
  expect(result.current.data).toBeUndefined()

  fetchMock.mockResolvedValueOnce(response([]))
  await act(async () => {
    await result.current.mutate()
  })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(result.current.error).toBeUndefined()
  expect(result.current.data).toMatchObject({ operationCount: 0, recommendations: [] })
})
