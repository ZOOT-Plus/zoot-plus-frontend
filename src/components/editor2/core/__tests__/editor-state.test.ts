import { act, cleanup, renderHook } from '@testing-library/react'
import { atom, createStore } from 'jotai'
import { afterEach, describe, expect, it } from 'vitest'

import { createStoreWrapper } from '../../../../../tests/jotai'
import {
  HISTORY_LIMIT_MIN,
  defaultEditorState,
  editorAtoms,
  historyAtom,
  useActiveState,
  type EditorGroup,
} from '../editor-state'

afterEach(cleanup)

describe('editor atoms', () => {
  it('resets editor state and clears validation issues', () => {
    const store = createStore()
    const state = store.get(editorAtoms.editor)

    expect(state).toEqual(defaultEditorState)

    store.set(editorAtoms.editor, {
      ...state,
      operation: {
        ...state.operation,
        opers: [{ id: 'temporary-operator', name: 'Operator' }],
      },
    })
    store.set(editorAtoms.globalErrors, [{ message: 'stale issue' }])
    store.set(editorAtoms.reset)

    expect(store.get(editorAtoms.editor)).toEqual(defaultEditorState)
    expect(store.get(editorAtoms.globalErrors)).toEqual([])
  })

  it('keeps skill levels per operator only until the operation is reset', () => {
    const store = createStore()
    const levels = editorAtoms.skillLevelOverrides
    store.set(levels('a'), { 2: 7 })
    expect(store.get(levels('a'))).toEqual({ 2: 7 })
    expect(store.get(levels('b'))).toEqual({})

    store.set(editorAtoms.reset)
    expect(store.get(levels('a'))).toEqual({})
  })

  it('projects groups through split atoms while preserving their operators', () => {
    const store = createStore()
    const group: EditorGroup = {
      id: 'group-1',
      name: 'Squad',
      opers: [{ id: 'operator-1', name: 'Operator' }],
    }

    store.set(editorAtoms.groups, [group])

    const groupAtom = store.get(editorAtoms.groupAtoms)[0]
    expect(store.get(groupAtom)).toEqual(group)

    store.set(groupAtom, (current) => ({ ...current, name: 'Updated squad' }))

    expect(store.get(editorAtoms.groups)).toEqual([{ ...group, name: 'Updated squad' }])
  })

  it('tracks and updates whether an entity is active', () => {
    const store = createStore()
    const activeIdAtom = atom<string | undefined>(undefined)
    const { result } = renderHook(() => useActiveState(activeIdAtom, 'group-1'), {
      wrapper: createStoreWrapper(store),
    })

    expect(result.current[0]).toBe(false)

    act(() => result.current[1](true))
    expect(result.current[0]).toBe(true)
    expect(store.get(activeIdAtom)).toBe('group-1')

    act(() => result.current[1](false))
    expect(result.current[0]).toBe(false)
    expect(store.get(activeIdAtom)).toBeUndefined()
  })

  it('normalizes a corrupted persisted history limit', () => {
    const store = createStore()
    // 旧版本把 NaN 写进过配置，JSON 往返后落在存储里就是 null
    store.set(editorAtoms.config, { historyLimit: null as unknown as number })

    expect(store.get(editorAtoms.config).historyLimit).toBe(HISTORY_LIMIT_MIN)
    expect(store.get(historyAtom).limit).toBe(HISTORY_LIMIT_MIN)

    store.set(editorAtoms.config, { historyLimit: 30 })
    expect(store.get(editorAtoms.config).historyLimit).toBe(30)
    expect(store.get(historyAtom).limit).toBe(30)
  })
})
