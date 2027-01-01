import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement as h, type ComponentProps } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { SWRConfig } from 'swr'
import { CopilotInfoToJSON } from 'zoot-plus-client'
import { afterEach, expect, it, vi } from 'vitest'

import type { Operation } from '../models/operation'
import { neoLayoutAtom } from '../store/pref'
import { OperationList, OperationListView } from './OperationList'

vi.mock('../apis/level', () => ({ useLevels: () => ({ data: [] }) }))
afterEach(() => {
  cleanup()
  getDefaultStore().set(neoLayoutAtom, true)
  vi.unstubAllGlobals()
})

it('allows individual selection in list mode and preserves it across layout changes', () => {
  const store = getDefaultStore()
  const data = {
    operations: [
      {
        id: 1,
        notEnoughRating: true,
        type: 'PRTS',
        status: 'PUBLIC',
        uploadTime: new Date(1000),
        uploaderId: '1',
        uploader: 'Author',
        ratingLevel: 0,
        ratingRatio: 0,
        like: 0,
        dislike: 0,
        content: '{}',
        parsedContent: { stageName: '1-7', minimumRequired: 'v6.0.0', doc: { title: 'Example' } },
      } satisfies Operation,
    ],
    total: 1,
    isLoading: false,
    isValidating: false,
    isReachingEnd: true,
    error: undefined,
    mutate: vi.fn(),
    setSize: vi.fn(),
  }
  render(h(MemoryRouter, null, h(OperationListView, { data, multiselect: true })))
  expect(screen.getByRole('link', { name: 'Example' }).getAttribute('href')).toBe('/?op=1')
  expect(screen.getByRole('link', { name: 'Author' }).getAttribute('href')).toBe('/profile/1')
  const toggle = (pressed: boolean) => within(screen.getByRole('listitem')).getByRole('button', { pressed })
  act(() => store.set(neoLayoutAtom, false))
  fireEvent.click(toggle(false))
  expect(screen.getByText('1 Jobs selected')).toBeTruthy()
  act(() => store.set(neoLayoutAtom, true))
  fireEvent.click(toggle(true))
  expect(screen.getByText('0 Jobs selected')).toBeTruthy()
})

function groupOperation(id: number, title: string, groups: string[][]): Operation {
  const parsedContent = {
    stageName: '1-7',
    minimumRequired: 'v6.0.0',
    doc: { title },
    groups: groups.map((names, index) => ({
      name: 'Group ' + index,
      opers: names.map((name) => ({ name })),
    })),
  }
  return {
    id,
    type: 'PRTS',
    status: 'PUBLIC',
    notEnoughRating: true,
    uploadTime: new Date(1000),
    uploaderId: '1',
    uploader: 'Author',
    ratingLevel: 0,
    ratingRatio: 0,
    like: 0,
    dislike: 0,
    content: JSON.stringify(parsedContent),
    parsedContent,
  }
}

function renderSearch(props: ComponentProps<typeof OperationList>) {
  return render(
    h(
      SWRConfig,
      { value: { provider: () => new Map(), shouldRetryOnError: false } },
      h(MemoryRouter, null, h(OperationList, props)),
    ),
  )
}

it('hides fully excluded groups and automatically loads enough usable results', async () => {
  const blocked = groupOperation(1, 'All excluded', [['能天使', '银灰']])
  const partiallyAllowed = groupOperation(2, 'Alternative usable', [['银灰', '史尔特尔']])
  const secondGroupBlocked = groupOperation(3, 'Second group excluded', [['史尔特尔'], ['“银灰”', ' 能\u3000天使\t']])
  const allowed = groupOperation(4, 'Second page usable', [['史尔特尔']])
  const fetchPage = vi.fn(async (url: string) => {
    const params = new URL(url).searchParams
    expect(params.get('operator')).toBe('~能天使,~银灰')
    const first = params.get('page') === '1'
    const operations = first ? [blocked, partiallyAllowed] : [secondGroupBlocked, allowed]
    return Response.json({
      status_code: 200,
      data: { data: operations.map(CopilotInfoToJSON), has_next: first, total: 4 },
    })
  })
  vi.stubGlobal('fetch', fetchPage)

  renderSearch({ limit: 2, orderBy: 'hot', operator: { included: [], excluded: ['能天使', '银灰'] } })
  expect(await screen.findByRole('link', { name: 'Alternative usable' })).toBeTruthy()
  expect(await screen.findByRole('link', { name: 'Second page usable' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'All excluded' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Second group excluded' })).toBeNull()
  expect(fetchPage.mock.calls.map(([url]) => new URL(url).searchParams.get('page'))).toEqual(['1', '2'])
})

it.each(['银灰', ' 银 灰\t'])('does not count excluded %s as roster-ready', async (excluded) => {
  const ownedOperators = new Map(
    ['银灰', '能天使'].map((name) => [
      name,
      { name, rarity: 6, elite: 2, level: 90, masteryLevels: [], moduleLevels: {} },
    ]),
  )
  const operations = [
    groupOperation(1, 'Needs support', [['银灰', '史尔特尔']]),
    groupOperation(2, 'Ready alternative', [['银灰', '能天使']]),
  ]
  vi.stubGlobal('fetch', async () =>
    Response.json({
      status_code: 200,
      data: { data: operations.map(CopilotInfoToJSON), has_next: false, total: 2 },
    }),
  )
  renderSearch({
    operator: { included: [], excluded: [excluded] },
    operatorMatcher: { modes: ['ready'], ownedOperators },
  })
  expect(await screen.findByRole('link', { name: 'Ready alternative' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Needs support' })).toBeNull()
  expect(ownedOperators.has('银灰')).toBe(true)
})

it.each(['prts://1', 'maa://1'])(
  'preserves exact short-code lookups despite excluded operators (%s)',
  async (keyword) => {
    const operation = groupOperation(1, 'Exact lookup', [['银灰']])
    const fetchPage = vi.fn(async (url: string) => {
      const params = new URL(url).searchParams
      expect(params.get('operator')).toBeNull()
      expect(params.get('copilotIds')).toBe('1')
      return Response.json({
        status_code: 200,
        data: { data: [CopilotInfoToJSON(operation)], has_next: false, total: 1 },
      })
    })
    vi.stubGlobal('fetch', fetchPage)
    renderSearch({ keyword, operator: { included: [], excluded: ['银灰'] } })
    expect(await screen.findByRole('link', { name: 'Exact lookup' })).toBeTruthy()
    expect(fetchPage).toHaveBeenCalledTimes(1)
  },
)

it('limits automatic empty-page loading and still permits manual continuation', async () => {
  const fetchPage = vi.fn(async (url: string) => {
    const page = Number(new URL(url).searchParams.get('page'))
    const operation =
      page < 7
        ? groupOperation(page, 'Excluded ' + page, [['银灰']])
        : groupOperation(page, 'Later usable', [['史尔特尔']])
    return Response.json({
      status_code: 200,
      data: { data: [CopilotInfoToJSON(operation)], has_next: page < 7, total: 7 },
    })
  })
  vi.stubGlobal('fetch', fetchPage)
  renderSearch({ limit: 1, orderBy: 'hot', operator: { included: [], excluded: ['银灰'] } })
  await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(6))
  const more = await screen.findByRole('button', { name: 'Load More' })
  await waitFor(() => expect((more as HTMLButtonElement).disabled).toBe(false))
  expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  fireEvent.click(more)
  expect(await screen.findByRole('link', { name: 'Later usable' })).toBeTruthy()
  expect(fetchPage).toHaveBeenCalledTimes(7)
})

it('stops automatic paging when an appended request fails, without losing visible results', async () => {
  const firstPage = [groupOperation(1, 'Excluded', [['银灰']]), groupOperation(2, 'Available', [['史尔特尔']])]
  let failAppend!: (error: Error) => void
  const pendingAppend = new Promise<Response>((_, reject) => {
    failAppend = reject
  })
  const fetchPage = vi.fn(async (url: string) => {
    if (new URL(url).searchParams.get('page') !== '1') return pendingAppend
    return Response.json({
      status_code: 200,
      data: { data: firstPage.map(CopilotInfoToJSON), has_next: true, total: 4 },
    })
  })
  vi.stubGlobal('fetch', fetchPage)
  renderSearch({ limit: 2, orderBy: 'hot', operator: { included: [], excluded: ['银灰'] } })
  expect(await screen.findByRole('link', { name: 'Available' })).toBeTruthy()
  await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2))
  await act(async () => {
    failAppend(new Error('Connection failed'))
  })
  const more = await screen.findByRole('button', { name: 'Load More' })
  await waitFor(() => expect((more as HTMLButtonElement).disabled).toBe(false))
  expect(screen.getByRole('link', { name: 'Available' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Excluded' })).toBeNull()
  expect(fetchPage).toHaveBeenCalledTimes(2)
})

it('handles a rejected setSize promise and defers further automatic requests after an error', async () => {
  let rejectAppend!: (error: Error) => void
  const pending = new Promise<undefined>((_, reject) => {
    rejectAppend = reject
  })
  const catchAppend = vi.spyOn(pending, 'catch')
  const setSize = vi.fn(() => pending)
  const data = {
    operations: [groupOperation(1, 'Excluded', [['银灰']])],
    total: 2,
    isLoading: false,
    isValidating: false,
    isReachingEnd: false,
    error: undefined as Error | undefined,
    mutate: vi.fn(),
    setSize,
  }
  const excludedOperators = ['银灰']
  const renderList = () => h(MemoryRouter, null, h(OperationListView, { data: { ...data }, excludedOperators }))
  const { rerender } = render(renderList())
  expect(setSize).toHaveBeenCalledTimes(1)
  expect(catchAppend).toHaveBeenCalledTimes(1)
  await act(async () => {
    data.error = new Error('Append failed')
    rejectAppend(data.error)
    rerender(renderList())
  })
  expect(setSize).toHaveBeenCalledTimes(1)
})
