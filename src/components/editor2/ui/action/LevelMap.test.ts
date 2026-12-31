import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { MAP_ORIGIN } from '../../../editor-shared/floatingMap/connection'
import { type EditorAction, editorAtoms, historyAtom } from '../../core/editor-state'
import { useHistoryControls } from '../../core/history'
import { LevelMap } from './LevelMap'

vi.mock('../../../../apis/level', () => ({ useLevels: () => ({ data: [] }) }))

afterEach(cleanup)

it('undoes a map pick as one edit, including the replaced click rectangle', () => {
  const store = getDefaultStore()
  store.set(editorAtoms.reset)
  const click: EditorAction = { id: 'click', type: CopilotDocV1.Type.Click, rect: [1, 2, 3, 4] }
  store.set(editorAtoms.actions, [click])
  const { result } = renderHook(() => useHistoryControls(historyAtom))
  render(createElement(LevelMap))
  const pick = () =>
    fireEvent(
      window,
      new MessageEvent('message', {
        origin: MAP_ORIGIN,
        data: { type: 'tileClick', data: { maaLocation: [2, 1] } },
      }),
    )

  pick()
  expect(store.get(historyAtom).index).toBe(0)
  act(() => store.set(editorAtoms.activeActionIdAtom, click.id))
  pick()
  expect(store.get(editorAtoms.actions)).toEqual([{ id: click.id, type: click.type, location: [2, 1] }])
  expect(store.get(historyAtom).index).toBe(1)
  pick()
  expect(store.get(historyAtom).index).toBe(1)
  act(() => result.current.undo())
  expect(store.get(editorAtoms.actions)).toEqual([click])
  act(() => result.current.redo())
  expect(store.get(editorAtoms.actions)).toEqual([{ id: click.id, type: click.type, location: [2, 1] }])
})
