import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { useLevelPicker } from './useLevelPicker'

vi.mock('../apis/level', () => {
  const data = [
    {
      levelId: 'obt/main/level_main_08-01',
      stageId: 'main_08-01',
      catOne: 'Main',
      catTwo: 'Chapter 8',
      catThree: 'R8-1',
      name: 'Expected',
      width: 10,
      height: 10,
    },
    {
      levelId: 'obt/main/level_main_08-16',
      stageId: 'main_08-16',
      catOne: 'Main',
      catTwo: 'Chapter 8',
      catThree: 'JT8-2',
      name: 'Unrelated',
      width: 10,
      height: 10,
    },
  ]
  return { useLevels: () => ({ data }) }
})

afterEach(cleanup)

it('uses literal code matching for all stage pickers after debouncing', async () => {
  for (const mode of ['filter', 'editor', 'classic'] as const) {
    const { result, unmount } = renderHook(() => useLevelPicker('', mode))
    const matches = () => result.current.options.itemListPredicate().map((level) => level.catThree)
    expect(matches()).toEqual(['R8-1', 'JT8-2'])
    act(() => result.current.options.onQueryChange('8-1'))
    await waitFor(() => expect(matches()).toEqual(['R8-1']))
    unmount()
  }
})
