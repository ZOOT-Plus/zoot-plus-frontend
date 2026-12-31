import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement, Fragment, type PropsWithChildren } from 'react'
import { SWRConfig } from 'swr'
import { afterEach, expect, it, vi } from 'vitest'

import { getDefaultStore } from 'jotai'
import { authAtom } from 'store/auth'
import { useRefreshOperations } from 'apis/operation'
import { i18n } from '../i18n/i18n'
import { type OperatorMatchMode } from '../models/operatorMatcher'
import { OperationSetList } from './OperationSetList'

const api = vi.hoisted(() => ({ sets: vi.fn(), operations: vi.fn() }))
vi.mock('utils/zoot-plus-client', () => ({
  OperationApi: class {
    queriesCopilot = api.operations
  },
  OperationSetApi: class {
    querySets = api.sets
  },
}))
vi.mock('./OperationSetCard', () => {
  const Card = ({ operationSet }: { operationSet: { id: number } }) =>
    createElement('div', null, 'Set ' + operationSet.id)
  return { OperationSetCard: Card }
})

afterEach(() => {
  cleanup()
  getDefaultStore().set(authAtom, {})
  vi.resetAllMocks()
})

function sets(members: number[][], hasNext = false, start = 1) {
  return {
    data: { data: members.map((copilotIds, i) => ({ id: start + i, copilotIds })), hasNext, total: members.length },
  }
}

function jobs(ids: number[]) {
  return {
    data: {
      data: ids.map((id) => ({ id, content: '{"stage_name":"1-7"}' })),
      hasNext: ids.length === 100,
      total: ids.length,
    },
  }
}

function range(start: number, count: number) {
  return Array.from({ length: count }, (_, i) => start + i)
}

const ownedOperators = new Map()
const list = (...modes: OperatorMatchMode[]) =>
  createElement(OperationSetList, { operatorMatcher: modes.length ? { modes, ownedOperators } : undefined })

function wrapper({ children }: PropsWithChildren) {
  return createElement(
    SWRConfig,
    { value: { provider: () => new Map(), shouldRetryOnError: false, revalidateOnFocus: false } },
    children,
  )
}

it('skips oversized sets only while matching, and matches 100 jobs in a single query', async () => {
  const ids = range(1, 100)
  api.sets.mockResolvedValue(sets([ids, range(101, 101), [2, 3], []]))
  api.operations.mockResolvedValue(jobs(ids))
  const ui = render(list(), { wrapper })
  await screen.findByText('Set 2')
  expect(api.operations).not.toHaveBeenCalled()
  ui.rerender(list('ready'))
  await screen.findByText('Set 1')
  expect(screen.getByText('Set 3')).toBeTruthy()
  expect(screen.queryByText('Set 2')).toBeNull()
  expect(screen.queryByText('Set 4')).toBeNull()
  expect(api.operations).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ page: 1, limit: 100, copilotIds: ids }),
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  )
  ui.rerender(list('blocked'))
  expect(screen.getByText('Set 4')).toBeTruthy()
  expect(screen.queryByText('Set 2')).toBeNull()
  expect(api.operations).toHaveBeenCalledTimes(1)
})

it('treats an omitted ID as blocked and refreshes both missing and returned jobs through SWR', async () => {
  api.sets.mockResolvedValue(sets([[1], [2], [1, 2]]))
  api.operations.mockResolvedValueOnce(jobs([1])).mockResolvedValueOnce(jobs([2]))
  function Page() {
    const refresh = useRefreshOperations()
    return createElement('div', null, createElement('button', { onClick: refresh }, 'Refresh'), list('blocked'))
  }
  render(createElement(Page), { wrapper })
  await screen.findByText('Set 2')
  expect(screen.getByText('Set 3')).toBeTruthy()
  expect(screen.queryByText('Set 1')).toBeNull()
  fireEvent.click(screen.getByText('Refresh'))
  await screen.findByText('Set 1')
  expect(screen.queryByText('Set 2')).toBeNull()
  expect(api.operations).toHaveBeenCalledTimes(2)
})

it('keeps prior cards during pagination and retries only failed batches', async () => {
  const first = range(1, 50).map((id) => [id])
  api.sets.mockImplementation(({ copilotSetQuery: { page } }) =>
    page === 1 ? sets(first, true) : sets([[1, 51]], false, 51),
  )
  let fail!: (error: Error) => void
  api.operations
    .mockResolvedValueOnce(jobs(range(1, 50)))
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject
        }),
    )
    .mockResolvedValueOnce(jobs([51]))
  render(list('ready'), { wrapper })
  await screen.findByText('Set 1')
  fireEvent.click(screen.getByText(i18n.components.OperationSetList.load_more))
  await waitFor(() => expect(api.operations).toHaveBeenCalledTimes(2))
  expect(api.sets.mock.calls.map(([req]) => req.copilotSetQuery.page)).toEqual([1, 2])
  expect(api.operations.mock.calls[1][0].copilotIds).toEqual([51])
  expect(screen.getByText('Set 1')).toBeTruthy()
  await act(async () => fail(new Error('offline')))
  await screen.findByText(i18n.components.OperationSetList.match_failed)
  expect(screen.getByText('Set 1')).toBeTruthy()
  expect(screen.queryByText('Set 51')).toBeNull()
  fireEvent.click(screen.getByText(i18n.components.Suspensable.retry))
  await screen.findByText('Set 51')
  expect(api.operations).toHaveBeenCalledTimes(3)
  expect(api.operations.mock.calls[2][0].copilotIds).toEqual([51])
})

function deferOperations() {
  const finish: (() => void)[] = []
  api.operations.mockImplementation(
    ({ copilotIds }) => new Promise((resolve) => finish.push(() => resolve(jobs(copilotIds)))),
  )
  return finish
}

it('limits simultaneous batches and does not fetch additional operation pages', async () => {
  const groups = [1, 101, 201, 301].map((start) => range(start, 100))
  api.sets.mockResolvedValue(sets(groups))
  const finish = deferOperations()
  render(list('ready'), { wrapper })
  await waitFor(() => expect(finish).toHaveLength(3))
  await act(async () => finish[1]())
  await waitFor(() => expect(finish).toHaveLength(4))
  await act(async () => finish.forEach((resolve) => resolve()))
  expect(screen.getAllByText(/^Set /)).toHaveLength(4)
  expect(api.operations).toHaveBeenCalledTimes(4)
})

it('skips both unmounted and already queued batches when switching searches twice', async () => {
  api.sets
    .mockResolvedValueOnce(sets([1, 101, 201, 301].map((start) => range(start, 100))))
    .mockResolvedValueOnce(sets([[501]], false, 5))
    .mockResolvedValueOnce(sets([[601]], false, 6))
  const finish = deferOperations()
  const props = { operatorMatcher: { modes: ['ready' as const], ownedOperators } }
  const ui = render(createElement(OperationSetList, props), { wrapper })
  await waitFor(() => expect(finish).toHaveLength(3))
  await act(async () => ui.rerender(createElement(OperationSetList, { ...props, keyword: 'intermediate' })))
  await act(async () => ui.rerender(createElement(OperationSetList, { ...props, keyword: 'new' })))
  expect(api.sets).toHaveBeenCalledTimes(3)
  expect(finish).toHaveLength(3)
  await act(async () => finish[0]())
  await waitFor(() => expect(finish).toHaveLength(4))
  await act(async () => finish.forEach((resolve) => resolve()))
  expect(api.operations.mock.calls[3][0].copilotIds).toEqual([601])
  expect(api.operations).toHaveBeenCalledTimes(4)
  expect(screen.getByText('Set 6')).toBeTruthy()
  expect(screen.queryByText('Set 1')).toBeNull()

  api.operations.mockResolvedValue(jobs([501]))
  ui.rerender(createElement(OperationSetList, { ...props, keyword: 'intermediate' }))
  await screen.findByText('Set 5')
  expect(api.operations).toHaveBeenCalledTimes(5)
})

it('keeps a queued batch when its first subscriber unmounts but another list still needs it', async () => {
  api.sets
    .mockResolvedValueOnce(sets([1, 101, 201].map((start) => range(start, 100))))
    .mockResolvedValueOnce(sets([[501]], false, 5))
    .mockResolvedValueOnce(sets([[501]], false, 6))
  const finish = deferOperations()
  const lists = (...keywords: string[]) =>
    createElement(
      Fragment,
      null,
      keywords.map((keyword) =>
        createElement(OperationSetList, {
          key: keyword,
          keyword,
          operatorMatcher: { modes: ['ready'], ownedOperators },
        }),
      ),
    )
  const ui = render(lists('busy'), { wrapper })
  await waitFor(() => expect(finish).toHaveLength(3))
  await act(async () => ui.rerender(lists('first')))
  await act(async () => ui.rerender(lists('first', 'second')))
  await act(async () => ui.rerender(lists('second')))
  expect(finish).toHaveLength(3)
  await act(async () => finish.forEach((resolve) => resolve()))
  await waitFor(() => expect(finish).toHaveLength(4))
  await act(async () => finish[3]())
  expect(screen.getByText('Set 6')).toBeTruthy()
  expect(api.operations).toHaveBeenCalledTimes(4)
})

it('cancels a queued batch independently of the same IDs in another SWR cache', async () => {
  api.sets
    .mockResolvedValueOnce(sets([1, 101, 201].map((start) => range(start, 100))))
    .mockResolvedValue(sets([[501]], false, 5))
  const finish = deferOperations()
  render(list('ready'), { wrapper })
  await waitFor(() => expect(finish).toHaveLength(3))
  const old = render(list('ready'), { wrapper })
  render(list('ready'), { wrapper })
  await waitFor(() => expect(screen.getAllByRole('progressbar')).toHaveLength(3))
  old.unmount()
  await act(async () => finish.forEach((resolve) => resolve()))
  await act(async () => finish[3]())
  expect(screen.getByText('Set 5')).toBeTruthy()
  expect(api.operations).toHaveBeenCalledTimes(4)
})

it('skips at most two extra pages when no sets qualify, without requesting jobs over the limit', async () => {
  api.sets.mockImplementation(({ copilotSetQuery: { page } }) => sets([range(1, 101)], true, page))
  render(list('ready', 'blocked'), { wrapper })
  await screen.findByText(i18n.components.OperationSetList.match_limit({ limit: 100 }))
  await waitFor(() => expect(api.sets.mock.calls.some(([req]) => req.copilotSetQuery.page === 3)).toBe(true))
  expect(Math.max(...api.sets.mock.calls.map(([req]) => req.copilotSetQuery.page))).toBe(3)
  expect(api.operations).not.toHaveBeenCalled()
})

it('does not show a cached private set to a different viewer or to a signed-out visitor', async () => {
  const store = getDefaultStore()
  store.set(authAtom, { userId: '1' })
  api.sets.mockResolvedValueOnce(sets([[1]])).mockResolvedValue(sets([]))
  render(list(), { wrapper })
  await screen.findByText('Set 1')
  await act(async () => store.set(authAtom, { userId: '2' }))
  await waitFor(() => expect(screen.queryByText('Set 1')).toBeNull())
  await act(async () => store.set(authAtom, {}))
  await waitFor(() => expect(api.sets).toHaveBeenCalledTimes(3))
  expect(screen.queryByText('Set 1')).toBeNull()
})
