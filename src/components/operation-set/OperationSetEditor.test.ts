import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { SWRConfig } from 'swr'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n/i18n'
import type { OperationSet } from '../../models/operation-set'
import { OperationSetEditorDialog } from './OperationSetEditor'

const api = vi.hoisted(() => ({ query: vi.fn(), update: vi.fn(), create: vi.fn() }))

vi.mock('utils/zoot-plus-client', () => ({
  OperationApi: class {
    queriesCopilot = api.query
  },
}))

vi.mock('apis/operation-set', () => ({
  updateOperationSet: api.update,
  createOperationSet: api.create,
  useRefreshOperationSets: () => vi.fn(),
}))

vi.mock('../../apis/level', () => ({
  useLevels: () => ({ data: [], isLoading: false }),
}))

vi.mock('components/Toaster', () => ({ AppToaster: { show: vi.fn() } }))

interface Query {
  copilotIds: number[]
  page: number
  limit: number
}

function pageResponse(ids: number[], { page, limit }: Query) {
  const sortedIds = [...ids].sort((a, b) => b - a)
  const pageIds = sortedIds.slice((page - 1) * limit, page * limit)
  return {
    data: {
      data: pageIds.map((id) => ({
        id,
        content: JSON.stringify({
          version: 3,
          doc: { title: `Job ${id}`, details: '' },
          stage_name: '1-7',
          minimum_required: 'v4.0.0',
        }),
      })),
      hasNext: pageIds.length >= limit,
      total: ids.length,
    },
  }
}

function holdPage(page: number) {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  api.query.mockImplementation(async (query: Query) => {
    if (query.page === page) await pending
    return pageResponse(query.copilotIds, query)
  })
  return release
}

function openEditor(ids: number[], isOpen = true) {
  const operationSet = {
    id: 1,
    name: 'My collection',
    description: '',
    status: 'PRIVATE',
    copilotIds: ids,
  } as OperationSet
  const cache = new Map()
  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(
      SWRConfig,
      {
        value: {
          provider: () => cache,
          dedupingInterval: 0,
          shouldRetryOnError: false,
          revalidateOnFocus: false,
        },
      },
      children,
    )
  const editor = (copilotIds: number[], open: boolean) =>
    createElement(OperationSetEditorDialog, {
      isOpen: open,
      operationSet: { ...operationSet, copilotIds },
      onClose: vi.fn(),
    })
  const result = render(editor(ids, isOpen), { wrapper })
  return {
    refreshMembership: (copilotIds: number[]) => result.rerender(editor(copilotIds, true)),
  }
}

async function save() {
  fireEvent.click(screen.getByRole('button', { name: i18n.components.operationSet.OperationSetEditor.save }))
  await waitFor(() => expect(api.update).toHaveBeenCalledOnce())
  return api.update.mock.calls[0][0].copilotIds
}

beforeEach(() => {
  vi.clearAllMocks()
  api.query.mockImplementation(async (query: Query) => pageResponse(query.copilotIds, query))
  api.update.mockResolvedValue(undefined)
  api.create.mockResolvedValue(undefined)
})

afterEach(cleanup)

describe('operation set membership editing', () => {
  it('links the title and description to their labels and focuses the missing title', async () => {
    openEditor([])
    const t = i18n.components.operationSet.OperationSetEditor
    const name = await screen.findByRole('textbox', { name: (text) => text.startsWith(t.title) })
    expect(screen.getByLabelText(t.description)).toBeTruthy()
    fireEvent.change(name, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: t.save }))
    await screen.findByText(t.title_required)
    await waitFor(() => expect(document.activeElement).toBe(name))
    expect(api.update).not.toHaveBeenCalled()
  })

  it('does not request job details for a closed dialog', async () => {
    openEditor([1], false)

    await act(async () => undefined)
    expect(api.query).not.toHaveBeenCalled()
  })

  it.each([{ ids: [2, 3, 4] }, { ids: [2, 3, 4, 5] }])(
    'uses refreshed membership $ids without losing local edits',
    async ({ ids: refreshedIds }) => {
      const editor = openEditor([1, 2, 3])
      await screen.findByText('Job 1')
      fireEvent.click(
        screen.getByRole('button', { name: i18n.components.operationSet.OperationSetEditor.reverse_list }),
      )
      fireEvent.click(screen.getByRole('checkbox', { name: /^2:/ }))

      editor.refreshMembership(refreshedIds)
      await screen.findByText('Job 4')

      expect(await save()).toEqual([3, ...refreshedIds.filter((id) => id > 3)])
    },
  )

  // A full page advertises hasNext even when the following page is empty.
  it.each([
    { count: 50, pages: [1] },
    { count: 51, pages: [1, 2] },
    { count: 100, pages: [1, 2] },
  ])('loads all pages and preserves the original order of $count jobs', async ({ count, pages }) => {
    const ids = Array.from({ length: count }, (_, index) => index + 1)
    openEditor(ids)

    await screen.findByText('Job 1')
    await waitFor(() =>
      expect(screen.queryAllByText(i18n.components.operationSet.OperationSetEditor.loading)).toHaveLength(0),
    )
    expect(screen.getAllByRole('checkbox')).toHaveLength(count + 1)
    expect(api.query.mock.calls.map(([query]) => query.page)).toEqual(pages)
    expect(await save()).toEqual(ids)
  })

  it.each([1, 2])('preserves all ids when saving while page %i is pending', async (page) => {
    const ids = Array.from({ length: 51 }, (_, i) => i + 1)
    const release = holdPage(page)
    openEditor(ids)
    await waitFor(() => expect(api.query).toHaveBeenCalledTimes(page))
    if (page === 2) expect(screen.getByText('Job 51')).toBeTruthy()

    expect(await save()).toEqual(ids)
    await act(async () => release())
  })

  it('preserves all ids after a request fails', async () => {
    api.query.mockRejectedValue(new Error('Details request failed'))
    openEditor([3, 1, 2])

    await screen.findByText('Details request failed')
    expect(await save()).toEqual([3, 1, 2])
  })

  it('retains unavailable jobs except those explicitly removed', async () => {
    api.query.mockImplementation(async (query: Query) => pageResponse([1, 3], query))
    openEditor([1, 2, 3, 4])

    await screen.findByText('Job 1')
    expect(screen.getAllByRole('checkbox')).toHaveLength(5)
    fireEvent.click(screen.getByRole('checkbox', { name: /^2:/ }))
    expect(await save()).toEqual([1, 3, 4])
  })

  it('keeps edits made while the next page is loading', async () => {
    const ids = Array.from({ length: 60 }, (_, index) => index + 1)
    const release = holdPage(2)
    openEditor(ids)

    await waitFor(() => expect(api.query).toHaveBeenCalledTimes(2))
    fireEvent.click(screen.getByRole('button', { name: i18n.components.operationSet.OperationSetEditor.reverse_list }))
    fireEvent.click(screen.getByRole('checkbox', { name: /^60:/ }))
    await act(async () => release())
    await screen.findByText('Job 1')

    expect(await save()).toEqual([...ids].reverse().filter((id) => id !== 60))
  })

  it('preserves the remaining ids if a later page fails', async () => {
    const ids = Array.from({ length: 60 }, (_, index) => index + 1)
    api.query.mockImplementation((query: Query) =>
      query.page === 1 ? Promise.resolve(pageResponse(ids, query)) : Promise.reject(new Error('Second page failed')),
    )
    openEditor(ids)

    await screen.findByText('Second page failed')
    fireEvent.click(screen.getByRole('checkbox', { name: /^60:/ }))
    expect(await save()).toEqual(ids.filter((id) => id !== 60))
  })

  it('does not restore the initial members after a refresh removes every job', async () => {
    const editor = openEditor([1, 2])
    await screen.findByText('Job 1')
    const label = i18n.components.operationSet.OperationSetEditor.reorder_job({ id: 1 })
    expect(screen.getByRole('button', { name: label }).tagName).toBe('BUTTON')
    editor.refreshMembership([])
    await screen.findByText(i18n.components.operationSet.OperationSetEditor.no_jobs_yet, { exact: false })
    expect(await save()).toEqual([])
  })

  it('allows intentionally removing every job', async () => {
    openEditor([1])

    await screen.findByText('Job 1')
    fireEvent.click(screen.getByRole('checkbox', { name: /^1:/ }))
    expect(await save()).toEqual([])
  })

  it.each([
    { sortKey: 'sort_by_title', expected: [1, 3, 2] },
    { sortKey: 'sort_by_id', expected: [1, 2, 3] },
  ] as const)('preserves unavailable ids when using $sortKey', async ({ sortKey, expected }) => {
    api.query.mockImplementation(async (query: Query) => pageResponse([1, 3], query))
    openEditor([3, 2, 1])
    await screen.findByText('Job 1')
    const t = i18n.components.operationSet.OperationSetEditor
    fireEvent.click(screen.getByRole('button', { name: t.quick_sort + '...' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: t[sortKey] }))

    expect(await save()).toEqual(expected)
  })
})
