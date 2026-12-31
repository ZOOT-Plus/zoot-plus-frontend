import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { SWRConfig } from 'swr'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { RecommendationResult } from 'zoot-plus-client'
import { recommendationParams } from '../models/recommendation'
import { snakeCaseKeysUnicode } from '../utils/object'
import { RecommendationsPage } from './recommendations'

const mock = vi.hoisted(() => ({ useRecommendations: vi.fn(), retry: vi.fn() }))
vi.mock('apis/recommendation', () => ({ useRecommendations: mock.useRecommendations }))
vi.mock('components/viewer/OperationViewer', () => ({
  OperationViewer: ({ operationId, onCloseDrawer }: { operationId: number; onCloseDrawer: () => void }) =>
    createElement('button', { onClick: onCloseDrawer }, 'Close operation ' + operationId),
}))

const data: RecommendationResult = {
  generatedAt: '2026-07-10T12:00:00',
  algorithmVersion: 1,
  operationCount: 100,
  familyCount: 10,
  invalidCount: 1,
  categories: ['主题曲'],
  activities: ['第一章'],
  stages: [{ id: 's1', name: '1-7' }],
  recommendations: [
    {
      operator: { id: 'char_103_angel', name: '能天使', role: 'Sniper', rarity: 6 },
      score: 20,
      stageCount: 3,
      familyCount: 4,
      recentStageCount: 2,
      recentFamilyCount: 3,
      status: 'CURRENT',
      branches: [
        {
          target: { elite: 2, level: 60, skill: 3, skillLevel: 10, module: null },
          usageShare: 1,
          coverage: 0.85,
          levelDataRatio: 1,
          skillDataRatio: 1,
          moduleDataRatio: 0,
        },
      ],
      sources: [
        {
          id: 123,
          title: 'Source operation',
          stageId: 's1',
          firstPublishedAt: '2026-07-01T00:00:00',
          likes: 90,
          dislikes: 10,
          views: 100,
          quality: 0.8,
          alternative: false,
        },
      ],
    },
  ],
}

const mount = (url = '/recommendations') =>
  render(
    createElement(MemoryRouter, { useTransitions: false, initialEntries: [url] }, createElement(RecommendationsPage)),
  )
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
beforeEach(() => {
  vi.clearAllMocks()
  mock.useRecommendations.mockReturnValue({
    data,
    activities: data.activities,
    stages: data.stages,
    isLoading: false,
    isValidating: false,
    error: undefined,
    mutate: mock.retry,
  })
})

const pressed = (group: string) =>
  within(screen.getByRole('group', { name: group }))
    .getAllByRole('button', { pressed: true })
    .map((button) => button.getAttribute('aria-label'))

async function choose(label: string, name: string) {
  fireEvent.click(screen.getByRole('combobox', { name: label }))
  const option = await screen.findByRole('option', { name })
  fireEvent.pointerDown(option)
  fireEvent.click(option)
}

describe('recommendation filters', () => {
  it('retains the query, class and stage when switching between the sidebar and mobile filters', () => {
    vi.stubGlobal('innerWidth', 1440)
    mount('/recommendations?role=Sniper&q=Exusiai&stageId=s1')
    expect(screen.getByRole('combobox', { name: 'Stage' }).textContent).toBe('1-7')
    vi.stubGlobal('innerWidth', 390)
    fireEvent.resize(window)
    expect(screen.getByText('Current use · 1-7')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Filters' })).toBeTruthy()
    vi.stubGlobal('innerWidth', 1440)
    fireEvent.resize(window)
    expect(screen.getByRole('combobox', { name: 'Stage' }).textContent).toBe('1-7')
    expect(pressed('Class')).toEqual(['Sniper'])
    expect(screen.getByDisplayValue('Exusiai')).toBeTruthy()
  })

  it('restores validated URL filters and ignores unsupported values', () => {
    expect(
      recommendationParams(new URLSearchParams('scope=HISTORY&days=0&coverage=0.9&closed=1&alternatives=0')),
    ).toMatchObject({ scope: 'HISTORY', days: 0, coverage: 0.9, includeClosed: true, includeAlternatives: false })
    expect(recommendationParams(new URLSearchParams('scope=bad&days=-1&coverage=NaN'))).toMatchObject({
      scope: 'RECENT',
      days: 180,
      coverage: 0.8,
      minOperationCount: 1,
    })
  })

  it('defaults unsupported catalog thresholds to 1', () => {
    for (const value of ['0', '-1', '2', '6', '11', '1.5', 'bad', 'Infinity', '2147483648']) {
      expect(recommendationParams(new URLSearchParams({ minOperationCount: value })).minOperationCount, value).toBe(1)
    }
    expect(recommendationParams(new URLSearchParams('minOperationCount=5')).minOperationCount).toBe(5)
  })

  it('keeps daily filters visible and folds optional settings by default', () => {
    mount()
    expect(screen.getByRole('combobox', { name: 'Use case' })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'Stage' })).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Stage category' })).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Training target' })).toBeNull()
    expect(screen.getByRole('button', { name: 'More options' }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'More options' }))
    expect(screen.getByRole('combobox', { name: 'Training target' }).textContent).toBe('Practical (80%)')
    expect(screen.getByRole('combobox', { name: 'Recent demand window' }).textContent).toBe('Last 180 days')
  })

  it('keeps dependent filters when reselecting a category and clears them when choosing All', async () => {
    mount('/recommendations?category=主题曲&activity=第一章&stageId=s1')
    await choose('Stage category', '主题曲')
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: '主题曲', activity: '第一章', stageId: 's1' }),
    )
    await choose('Stage category', 'All')
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: undefined, activity: undefined, stageId: undefined }),
    )
  })

  it('keeps the selected stage visible when the mobile filter drawer closes', async () => {
    vi.stubGlobal('innerWidth', 390)
    mount()
    expect(screen.queryByRole('combobox', { name: 'Stage' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await choose('Use case', 'Long-term reference')
    fireEvent.click(await screen.findByRole('combobox', { name: 'Stage' }))
    fireEvent.click(await screen.findByRole('option', { name: /1-7/ }))
    fireEvent.click(screen.getByRole('button', { name: 'View results' }))
    await waitFor(() => expect(screen.queryByRole('combobox', { name: 'Stage' })).toBeNull())
    expect(screen.getByText('Long-term reference · 1-7')).toBeTruthy()
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(
      expect.objectContaining({ scope: 'HISTORY', stageId: 's1' }),
    )
  })

  it('expands advanced settings from a shared link and hides irrelevant permanent filters', () => {
    mount('/recommendations?scope=PERMANENT&coverage=0.9')
    expect(screen.getByRole('button', { name: 'More options' }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('combobox', { name: 'Training target' }).textContent).toBe('Broad coverage (90%)')
    expect(screen.queryByRole('combobox', { name: 'Recent demand window' })).toBeNull()
    expect(screen.queryByRole('checkbox', { name: 'Include closed content' })).toBeNull()
  })

  it('normalizes unsupported presets and irrelevant permanent settings in old links', () => {
    expect(recommendationParams(new URLSearchParams('scope=PERMANENT&days=365&closed=1'))).toMatchObject({
      scope: 'PERMANENT',
      days: 180,
      includeClosed: false,
    })
    expect(recommendationParams(new URLSearchParams('scope=HISTORY&days=91&coverage=0.81'))).toMatchObject({
      scope: 'HISTORY',
      days: 0,
      coverage: 0.8,
    })
    expect(recommendationParams(new URLSearchParams('stageId=+s1+&category=+&activity=+第一章+'))).toMatchObject({
      stageId: 's1',
      category: undefined,
      activity: '第一章',
    })
  })

  it('uses server-approved activities independently of the stage count threshold', async () => {
    mock.useRecommendations.mockReturnValue({
      data: {
        ...data,
        activities: ['第一章', '聚合活动'],
        stages: [
          { id: 's1', name: '1-7', category: '主题曲', activity: '第一章' },
          { id: 'rune', name: 'Internal stage', category: '主题曲', activity: 'level_crisis_v2_03-01' },
        ],
      },
      activities: ['第一章', '聚合活动'],
    })
    mount('/recommendations?category=主题曲')
    fireEvent.click(screen.getByLabelText('Event or chapter'))
    await screen.findByRole('option', { name: '聚合活动' })
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(2)
    expect(screen.queryByRole('option', { name: 'level_crisis_v2_03-01' })).toBeNull()
  })

  it('blocks stale activities until the new category response arrives without hiding previous results', async () => {
    const { useRecommendations } =
      await vi.importActual<typeof import('../apis/recommendation')>('../apis/recommendation')
    mock.useRecommendations.mockImplementation(useRecommendations)
    const eventStages = [{ id: 's2', name: 'EV-1' }]
    const response = (activities: string[], stages = data.stages) =>
      Response.json({
        status_code: 200,
        data: snakeCaseKeysUnicode({ ...data, categories: ['主题曲', '活动关卡'], activities, stages }),
      })
    let resolveCategory!: (response: Response) => void
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response(['第一章']))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => (resolveCategory = resolve)))
      .mockResolvedValueOnce(response(['新活动'], eventStages))
    vi.stubGlobal('fetch', fetchMock)
    const Location = () => createElement('output', { 'data-testid': 'location' }, useLocation().search)
    render(
      createElement(
        SWRConfig,
        { value: { provider: () => new Map(), shouldRetryOnError: false, revalidateOnFocus: false } },
        createElement(
          MemoryRouter,
          { useTransitions: false, initialEntries: ['/recommendations?category=主题曲&activity=第一章&stageId=s1'] },
          createElement(RecommendationsPage),
          createElement(Location),
        ),
      ),
    )
    await waitFor(() => expect((screen.getByLabelText('Event or chapter') as HTMLButtonElement).disabled).toBe(false))
    expect(screen.getByLabelText('Event or chapter').textContent).toBe('第一章')

    await choose('Stage category', '活动关卡')
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    const activitySelect = screen.getByLabelText('Event or chapter') as HTMLButtonElement
    expect(activitySelect.disabled).toBe(true)
    expect((screen.getByLabelText('Stage') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(activitySelect)
    expect(screen.queryByRole('option', { name: '第一章' })).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Search event or chapter names' })).toBeNull()
    expect(screen.getByRole('article', { name: 'Exusiai' })).toBeTruthy()
    expect(activitySelect.textContent).toBe('Event or chapter')
    let search = new URLSearchParams(screen.getByTestId('location').textContent!)
    expect(search.get('category')).toBe('活动关卡')
    expect(search.has('activity')).toBe(false)
    expect(search.has('stageId')).toBe(false)

    await act(async () => resolveCategory(response(['新活动'], eventStages)))
    await waitFor(() => expect(activitySelect.disabled).toBe(false))
    expect((screen.getByLabelText('Stage') as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(activitySelect)
    const option = await screen.findByRole('option', { name: '新活动' })
    expect(screen.queryByRole('option', { name: '第一章' })).toBeNull()
    fireEvent.click(option)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    search = new URLSearchParams(screen.getByTestId('location').textContent!)
    expect(search.get('category')).toBe('活动关卡')
    expect(search.get('activity')).toBe('新活动')
    await waitFor(() => expect((screen.getByLabelText('Stage') as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByLabelText('Stage'))
    await screen.findByRole('option', { name: /EV-1/ })
    expect(screen.queryByRole('option', { name: /1-7/ })).toBeNull()
    expect(
      fetchMock.mock.calls.some(([url]) => {
        const query = new URL(url as string, 'http://localhost').searchParams
        return query.get('category') === '活动关卡' && query.get('activity') === '第一章'
      }),
    ).toBe(false)
  })

  it.each([
    ['role=bad&rarity=7,6.0,6%0A', 'All', ['6 stars', '5 stars', '4 stars']],
    ['role=bad&rarity=6', 'All', ['6 stars']],
    ['role=Sniper&rarity=NaN', 'Sniper', ['6 stars', '5 stars', '4 stars']],
  ])('falls back for unsupported local URL filters: %s', (query, role, rarity) => {
    mount(`/recommendations?${query}`)
    expect(screen.getByRole('article', { name: 'Exusiai' })).toBeTruthy()
    expect(pressed('Class')).toEqual([role])
    expect(pressed('Rarity')).toEqual(rarity)
  })

  it('restores advanced filters and clears only incompatible settings when changing scope', async () => {
    mount(
      '/recommendations?scope=HISTORY&days=365&category=活动关卡&activity=旧活动&stageId=old&closed=1&minOperationCount=10',
    )
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(
      expect.objectContaining({ scope: 'HISTORY', days: 365, minOperationCount: 10 }),
    )
    expect(screen.getByRole('combobox', { name: 'Stage category' }).textContent).toBe('活动关卡')
    await choose('Use case', 'Permanent stages')
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(
      expect.objectContaining({
        scope: 'PERMANENT',
        days: 180,
        category: undefined,
        activity: undefined,
        stageId: undefined,
        includeClosed: false,
        minOperationCount: 10,
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: /Include events and stages with fewer than 10/ }))
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(expect.objectContaining({ minOperationCount: 1 }))
    expect(screen.queryByRole('button', { name: /Include events and stages/ })).toBeNull()
  })

  it('searches every stage by code and ID while limiting the displayed options', async () => {
    mock.useRecommendations.mockReturnValue({
      data,
      stages: [
        ...Array.from({ length: 1000 }, (_, index) => ({ id: `stage_${index}`, name: `Other stage ${index}` })),
        { id: 'main_01-07', name: '1-7 Supply' },
        { id: 'main_01-07-hard', name: '1-7 Supply' },
        { id: 'main_00-01#f#', name: '0-1 Example' },
        { id: 'main_00-01', name: '0-1 Example' },
        { id: 's1', name: 'Other event' },
        { id: 's2', name: 'Other event' },
      ],
      isLoading: false,
      mutate: mock.retry,
    })
    mount()
    fireEvent.click(screen.getByLabelText('Stage'))
    const input = await screen.findByRole('combobox', { name: 'Search stage code, name, or ID' })
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(50)
    expect(screen.getByText('Keep typing to narrow the results.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(input))
    const labels = () => screen.getAllByRole('option').map((option) => option.textContent)
    fireEvent.input(input, { inputType: 'insertText', target: { value: '0-1 example' } })
    await waitFor(() => expect(labels()).toEqual(['Challenge · 0-1 Example', 'Standard · 0-1 Example']))
    fireEvent.input(input, { inputType: 'insertText', target: { value: 'other event' } })
    await waitFor(() => expect(labels()).toEqual(['s1 · Other event', 's2 · Other event']))
    fireEvent.input(input, { inputType: 'insertText', target: { value: ' 1-7 supply ' } })
    await waitFor(() => expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(2))
    expect(screen.queryByText('Keep typing to narrow the results.')).toBeNull()
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Standard · 1-7 Supply',
      'Challenge · 1-7 Supply',
    ])
    fireEvent.input(input, { inputType: 'insertText', target: { value: ' MAIN_01-07-HARD ' } })
    await waitFor(() => expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(1))
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(expect.objectContaining({ stageId: undefined }))
    await waitFor(() =>
      expect(input.getAttribute('aria-activedescendant')).toBe(
        screen.getByRole('option', { name: /MAIN_01-07-HARD/i }).id,
      ),
    )
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 13 })
    fireEvent.keyUp(input, { key: 'Enter', keyCode: 13 })
    await waitFor(() =>
      expect(mock.useRecommendations).toHaveBeenLastCalledWith(expect.objectContaining({ stageId: 'main_01-07-hard' })),
    )
    expect(screen.getByLabelText('Stage').textContent).toBe('Challenge · 1-7 Supply')
    fireEvent.click(screen.getByRole('button', { name: 'Clear Stage filter' }))
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(expect.objectContaining({ stageId: undefined }))
  })

  it('keeps server-filtered stages when a shared stage ID carries another entry’s metadata', async () => {
    const stages = [{ id: 's1', name: '1-7', category: '主题曲', activity: '第一章' }]
    mock.useRecommendations.mockReturnValue({
      data: { ...data, stages },
      stages,
    })
    mount('/recommendations?category=活动关卡&activity=新活动')
    fireEvent.click(screen.getByLabelText('Stage'))
    await screen.findByRole('option', { name: /1-7/ })
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(1)
  })

  it('restores selected labels and preserves unavailable URL selections until cleared', () => {
    mount('/recommendations?activity=第一章&stageId=missing-stage')
    expect(screen.getByLabelText('Event or chapter').textContent).toBe('第一章')
    expect(screen.getByLabelText('Stage').textContent).toBe('missing-stage')
    fireEvent.click(screen.getByRole('button', { name: 'Clear Stage filter' }))
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(
      expect.objectContaining({ activity: '第一章', stageId: undefined }),
    )
  })

  it('preserves the stage when the activity is unchanged and clears it when the activity is cleared', async () => {
    mount('/recommendations?activity=第一章&stageId=s1')
    fireEvent.click(screen.getByLabelText('Event or chapter'))
    const option = await screen.findByRole('option', { name: '第一章' })
    fireEvent.click(option)
    await waitFor(() => expect(screen.queryByRole('option', { name: '第一章' })).toBeNull())
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(
      expect.objectContaining({ activity: '第一章', stageId: 's1' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Clear Event or chapter filter' }))
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(
      expect.objectContaining({ activity: undefined, stageId: undefined }),
    )
    expect(screen.queryByRole('button', { name: 'Clear Stage filter' })).toBeNull()
  })

  it('searches activities and clears the selected stage when switching activities', async () => {
    mock.useRecommendations.mockReturnValue({ data, activities: ['新活动', '第一章'], stages: data.stages })
    mount('/recommendations?activity=第一章&stageId=s1')
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(expect.objectContaining({ stageId: 's1' }))
    fireEvent.click(screen.getByLabelText('Event or chapter'))
    const input = await screen.findByRole('combobox', { name: 'Search event or chapter names' })
    fireEvent.change(input, { target: { value: 'missing' } })
    await screen.findByText('No matches. Try another search.')
    fireEvent.change(input, { target: { value: '新' } })
    const option = await screen.findByRole('option', { name: '新活动' })
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(1)
    fireEvent.click(option)
    await waitFor(() => expect(screen.queryByRole('option', { name: '新活动' })).toBeNull())
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(
      expect.objectContaining({ activity: '新活动', stageId: undefined }),
    )
  })
})

describe('recommendation rarity filters', () => {
  it('reveals hidden name matches without clearing the query or stage filters', () => {
    const item = data.recommendations[0]
    const operator = { id: 'char_285_medic2', name: 'Lancet-2', role: 'Medic', rarity: 1 }
    mock.useRecommendations.mockReturnValue({ data: { ...data, recommendations: [item, { ...item, operator }] } })
    mount('/recommendations?stageId=s1&role=Sniper&q=Lancet')
    expect(screen.queryByRole('article')).toBeNull()
    expect(screen.queryByText(/widen the recent window/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show all matches (1)' }))
    expect(screen.getByRole('article').getAttribute('aria-label')).toBe('Lancet-2')
    expect(pressed('Rarity')).toEqual(['All'])
    expect(pressed('Class')).toEqual(['All'])
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(expect.objectContaining({ stageId: 's1' }))
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(screen.getAllByRole('article')).toHaveLength(2)
  })

  it('combines class and rarity selections and preserves the server order', () => {
    const operators = [
      { id: 'char_120_hibisc', name: '芙蓉', role: 'Medic', rarity: 3 },
      { id: 'char_103_angel', name: '能天使', role: 'Sniper', rarity: 6 },
      { id: 'char_285_medic2', name: 'Lancet-2', role: 'Medic', rarity: 1 },
      { id: 'char_196_sunbr', name: '古米', role: 'Tank', rarity: 4 },
      { id: 'char_501_durin', name: '杜林', role: 'Caster', rarity: 2 },
      { id: 'char_128_plosis', name: '白面鸮', role: 'Medic', rarity: 5 },
    ]
    mock.useRecommendations.mockReturnValue({
      data: {
        ...data,
        recommendations: operators.map((operator, index) => ({
          ...data.recommendations[0],
          operator,
          score: 60 - index,
        })),
      },
      isLoading: false,
    })
    mount()
    const names = () => screen.getAllByRole('article').map((item) => item.getAttribute('aria-label'))
    expect(names()).toEqual(['Exusiai', 'Gummy', 'Ptilopsis'])
    expect(screen.getAllByText('3 operators')).toHaveLength(1)
    expect(pressed('Rarity')).toEqual(['6 stars', '5 stars', '4 stars'])
    const stars = within(screen.getByRole('group', { name: 'Rarity' }))
    const classes = within(screen.getByRole('group', { name: 'Class' }))
    fireEvent.click(stars.getByRole('button', { name: 'All' }))
    expect(names()).toHaveLength(6)
    fireEvent.click(stars.getByRole('button', { name: '1 star' }))
    expect(names()).toEqual(['Lancet-2'])
    for (const label of ['3 stars', '4 stars', '6 stars']) fireEvent.click(stars.getByRole('button', { name: label }))
    fireEvent.click(classes.getByRole('button', { name: 'Medic' }))
    fireEvent.click(classes.getByRole('button', { name: 'Sniper' }))
    expect(names()).toEqual(['Hibiscus', 'Exusiai', 'Lancet-2'])
    fireEvent.click(stars.getByRole('button', { name: '1 star' }))
    fireEvent.click(classes.getByRole('button', { name: 'Sniper' }))
    expect(names()).toEqual(['Hibiscus'])
    fireEvent.click(classes.getByRole('button', { name: 'Medic' }))
    expect(pressed('Class')).toEqual(['All'])
    expect(names()).toEqual(['Hibiscus', 'Exusiai', 'Gummy'])
    fireEvent.change(screen.getByLabelText('Search operators'), { target: { value: 'Hibiscus' } })
    expect(screen.getByRole('article', { name: 'Hibiscus' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Search operators'), { target: { value: 'does-not-exist' } })
    expect(screen.getByText('No recommendations match these filters')).toBeTruthy()
    expect(screen.queryByRole('article')).toBeNull()
  })

  it('restores multiple values from a link, ignoring unsupported and duplicate choices', () => {
    mount('/recommendations?role=Sniper,Medic,bad&rarity=5,6,6,12')
    expect(pressed('Class')).toEqual(['Sniper', 'Medic'])
    expect(pressed('Rarity')).toEqual(['6 stars', '5 stars'])
    expect(screen.getByRole('article', { name: 'Exusiai' })).toBeTruthy()
  })

  it('keeps the scroll position on Show more but starts at the first result after a sidebar change', () => {
    const scrollTo = vi.fn()
    vi.stubGlobal('innerWidth', 1440)
    vi.stubGlobal('scrollY', 500)
    vi.stubGlobal('scrollTo', scrollTo)
    mock.useRecommendations.mockReturnValue({
      data: {
        ...data,
        recommendations: [6, 3].flatMap((rarity) =>
          Array.from({ length: 31 }, (_, index) => ({
            ...data.recommendations[0],
            operator: { ...data.recommendations[0].operator, id: `test-${rarity}-${index}`, rarity },
          })),
        ),
      },
      isLoading: false,
    })
    mount()
    expect(screen.getAllByRole('article')).toHaveLength(30)
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
    const cards = screen.getAllByRole('article')
    expect(cards).toHaveLength(31)
    expect(document.activeElement).toBe(within(cards[30]).getByRole('button'))
    expect(scrollTo).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '3 stars' }))
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    expect(screen.getAllByRole('article')).toHaveLength(30)
    const more = screen.getByRole('button', { name: 'Show more' })
    more.focus()
    fireEvent.click(more, { detail: 1 })
    expect(document.activeElement).toBe(more)
    expect(screen.getAllByRole('article')).toHaveLength(60)
    fireEvent.click(screen.getByRole('button', { name: 'Sniper' }))
    expect(screen.getAllByRole('article')).toHaveLength(30)
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
    expect(screen.getAllByRole('article')).toHaveLength(30)
    expect(pressed('Rarity')).toEqual(['6 stars', '5 stars', '4 stars'])
  })
})

describe('recommendation evidence', () => {
  it('summarizes missing requirements on the card but retains the details', async () => {
    const item = data.recommendations[0]
    const branches = [{ ...item.branches[0], target: { skill: 1 } }]
    mock.useRecommendations.mockReturnValue({ data: { ...data, recommendations: [{ ...item, branches }] } })
    mount()
    const card = within(screen.getByRole('article'))
    expect(card.getByText('Skill 1')).toBeTruthy()
    expect(card.getByText('Training unspecified')).toBeTruthy()
    expect(card.queryByText('Current use')).toBeNull()
    fireEvent.click(card.getByRole('button'))
    await screen.findByText('Elite phase and level unspecified')
    expect(screen.getByText('Skill 1 · Level unspecified')).toBeTruthy()
    expect(screen.getByText('Module unspecified')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByText('Module unspecified')).toBeNull())
  })

  it('shows demand once per skill and module, with individual coverage and expandable rare branches', async () => {
    const item = data.recommendations[0]
    const branch = item.branches[0]
    mock.useRecommendations.mockReturnValue({
      data: {
        ...data,
        recommendations: [
          {
            ...item,
            branches: [
              { ...branch, usageShare: 0.991 },
              { ...branch, target: { skill: 3, elite: 2, level: 15 }, usageShare: 0.991, coverage: 0.96 },
              { ...branch, target: { skill: 3, module: 0 }, usageShare: 0.005 },
              { ...branch, target: { skill: 1 }, usageShare: 0.004 },
            ],
          },
        ],
      },
    })
    mount()
    expect(screen.getByText('E2 Lv.60')).toBeTruthy()
    expect(screen.getByText('4 targets')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Exusiai · Targets and sources' }))
    await screen.findByText('E2 Lv.15')
    expect(screen.getAllByText(/99% of demand/)).toHaveLength(1)
    expect(screen.getByText('96% branch coverage')).toBeTruthy()
    expect(screen.getByText('Original module').closest('details')).toBeNull()
    const rare = screen.getByText(/Skill 1 ·/).closest('details')!
    expect(rare.open).toBe(false)
    expect(within(rare).getByText('<0.5% of demand')).toBeTruthy()
  })

  it('lazily renders the detail drawer and retains the selected card while searching', async () => {
    mount()
    expect(screen.queryByText(/Module unspecified/)).toBeNull()
    expect(screen.queryByText('Source operation')).toBeNull()
    const article = screen.getByRole('article')
    fireEvent.click(screen.getByRole('button', { name: 'Exusiai · Targets and sources' }))
    await screen.findByText('Source operation')
    expect(screen.getByText('Module unspecified')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Search operators'), { target: { value: 'Exusiai' } })
    expect(screen.getByRole('article', { hidden: true })).toBe(article)
    expect(screen.getByText('Source operation')).toBeTruthy()
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(expect.objectContaining({ scope: 'RECENT', days: 180 }))
    expect(screen.queryByText(/Module level/)).toBeNull()
    expect(screen.getByText(/100 automatic operations and 10 independent strategies/)).toBeTruthy()
    expect(screen.getByText('1 operator')).toBeTruthy()
    expect(screen.getByText('Calculated at 2026-07-10 12:00:00')).toBeTruthy()
    expect(screen.queryByText(/other operation lacked/)).toBeNull()
  })

  it('opens a source in the operation drawer and returns to the same filtered operator details', async () => {
    mount('/recommendations?role=Sniper&stageId=s1')
    const card = screen.getByRole('article', { name: 'Exusiai' })
    const trigger = screen.getByRole('button', { name: 'Exusiai · Targets and sources' })
    trigger.focus()
    fireEvent.click(trigger)
    const source = await screen.findByRole('link', { name: 'Source operation' })
    expect(card.getAttribute('aria-current')).toBe('true')
    source.focus()
    fireEvent.click(source)
    const close = await screen.findByRole('button', { name: 'Close operation 123' })
    await waitFor(() => expect(document.activeElement).toBe(close.closest('[role="dialog"]')))
    expect(card.getAttribute('aria-current')).toBe('true')
    fireEvent.click(close)
    await waitFor(() => expect(screen.queryByText('Close operation 123')).toBeNull())
    expect(screen.getByRole('link', { name: 'Source operation' })).toBe(source)
    await waitFor(() => expect(document.activeElement).toBe(source))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    expect(card.hasAttribute('aria-current')).toBe(false)
    expect(pressed('Class')).toEqual(['Sniper'])
    expect(mock.useRecommendations).toHaveBeenLastCalledWith(expect.objectContaining({ stageId: 's1' }))
  })

  it('keeps previous results visible during loading and after a refresh failure', () => {
    mock.useRecommendations.mockReturnValue({ data, isLoading: true, isValidating: true, mutate: mock.retry })
    const view = mount()
    expect(screen.getByRole('article')).toBeTruthy()
    expect(screen.getByText(/Updating recommendations/)).toBeTruthy()
    mock.useRecommendations.mockReturnValue({ data, error: new Error('offline'), mutate: mock.retry })
    view.rerender(createElement(MemoryRouter, { useTransitions: false }, createElement(RecommendationsPage)))
    expect(screen.getByRole('article')).toBeTruthy()
    expect(screen.getByText(/Previous results are still shown/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(mock.retry).toHaveBeenCalled()
  })

  it('clears invalid catalog filters instead of retrying a legacy HTTP 200 business error', async () => {
    const { useRecommendations } =
      await vi.importActual<typeof import('../apis/recommendation')>('../apis/recommendation')
    mock.useRecommendations.mockImplementation(useRecommendations)
    const onErrorRetry = vi.fn()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ status_code: 400, message: 'Invalid filter' }))
      .mockResolvedValueOnce(Response.json({ status_code: 200, data: snakeCaseKeysUnicode(data) }))
    vi.stubGlobal('fetch', fetchMock)
    render(
      createElement(
        SWRConfig,
        { value: { provider: () => new Map(), onErrorRetry } },
        createElement(
          MemoryRouter,
          {
            useTransitions: false,
            initialEntries: ['/recommendations?scope=HISTORY&category=old&activity=old&stageId=missing'],
          },
          createElement(RecommendationsPage),
        ),
      ),
    )
    const clear = await screen.findByRole('button', { name: 'Clear stage filters' })
    expect(onErrorRetry).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    fireEvent.click(clear)
    await screen.findByRole('article')
    const params = new URL(fetchMock.mock.calls[1][0], 'http://localhost').searchParams
    expect(params.get('scope')).toBe('HISTORY')
    for (const name of ['category', 'activity', 'stageId']) expect(params.has(name)).toBe(false)
  })

  it('announces loading while waiting for results', () => {
    mock.useRecommendations.mockReturnValue({
      data: undefined,
      isLoading: true,
      isValidating: true,
      mutate: mock.retry,
    })
    mount()
    expect(screen.getByRole('status').getAttribute('aria-label')).toBe('Loading...')
  })
})
