import { act, cleanup, renderHook } from '@testing-library/react'
import { atom, createStore } from 'jotai'
import { afterEach, describe, expect, it } from 'vitest'

import { createStoreWrapper } from '../../../../../tests/jotai'
import { createHistoryAtom, useHistoryControls, useHistoryEdit, useHistoryValue } from '../history'

afterEach(cleanup)

describe('createHistoryAtom', () => {
  it('reflects the current state, restores selected history, and resets its stack', () => {
    const stateAtom = atom({ value: 0 })
    const historyAtom = createHistoryAtom(stateAtom, 5)
    const store = createStore()
    const history = store.get(historyAtom)

    expect(history.stack).toHaveLength(1)
    expect(history.stack[0]).toMatchObject({ action: 'init', state: { value: 0 } })

    store.set(historyAtom, {
      ...history,
      stack: [...history.stack, { action: 'increment', desc: 'Increment', state: { value: 1 }, time: Date.now() }],
      index: 1,
    })

    expect(store.get(stateAtom)).toEqual({ value: 1 })
    expect(store.get(historyAtom).index).toBe(1)

    store.set(historyAtom, 'RESET')

    expect(store.get(historyAtom).stack).toHaveLength(1)
    expect(store.get(historyAtom).stack[0].state).toEqual({ value: 1 })
    expect(store.get(historyAtom).limit).toBe(5)
  })
})

function renderHistory() {
  const stateAtom = atom({ value: 0 })
  const historyAtom = createHistoryAtom(stateAtom, 5)
  const store = createStore()
  const { result } = renderHook(
    () => ({
      ...useHistoryControls(historyAtom),
      ...useHistoryValue(historyAtom),
      edit: useHistoryEdit(historyAtom),
    }),
    { wrapper: createStoreWrapper(store) },
  )

  function editValue(value: number, squashBy?: string) {
    act(() =>
      result.current.edit((_, set) => {
        set(stateAtom, { value })
        return { action: 'set-value', desc: 'Set value', squashBy }
      }),
    )
  }
  return { result, store, stateAtom, editValue }
}

it('keeps the selected state and undo/redo availability in sync when navigating history', () => {
  const { result, store, stateAtom, editValue } = renderHistory()
  expect(result.current).toMatchObject({ state: { value: 0 }, canUndo: false, canRedo: false })

  editValue(1)
  editValue(2)
  expect(result.current).toMatchObject({ state: { value: 2 }, canUndo: true, canRedo: false })

  act(() => result.current.undo())
  expect(result.current).toMatchObject({ state: { value: 1 }, canUndo: true, canRedo: true })
  expect(store.get(stateAtom)).toEqual({ value: 1 })

  act(() => result.current.undo())
  expect(result.current).toMatchObject({ state: { value: 0 }, canUndo: false, canRedo: true })
  expect(store.get(stateAtom)).toEqual({ value: 0 })
  act(() => result.current.undo())
  expect(result.current.history.index).toBe(0)

  act(() => result.current.redo())
  expect(store.get(stateAtom)).toEqual({ value: 1 })

  act(() => result.current.checkout(2))
  expect(store.get(stateAtom)).toEqual({ value: 2 })

  act(() => result.current.redo())
  expect(result.current.history.index).toBe(2)

  act(() => result.current.checkout(-1))
  act(() => result.current.checkout(3))
  expect(result.current.history.index).toBe(2)

  act(() => result.current.checkout(0))
  expect(store.get(stateAtom)).toEqual({ value: 0 })
})

describe('useHistoryEdit', () => {
  it('records edits and squashes consecutive matching checkpoints', () => {
    const { result, store, stateAtom, editValue } = renderHistory()
    editValue(1, 'value')
    editValue(2, 'value')

    const { history } = result.current
    expect(store.get(stateAtom)).toEqual({ value: 2 })
    expect(history.stack).toHaveLength(2)
    expect(history.stack[0].state).toEqual({ value: 0 })
    expect(history.stack[1]).toMatchObject({
      action: 'set-value',
      squashBy: 'value',
      state: { value: 2 },
    })
  })

  it('applies skipped edits without adding a history entry', () => {
    const { result, store, stateAtom } = renderHistory()

    act(() =>
      result.current.edit((_, set, skip) => {
        set(stateAtom, { value: 1 })
        return skip
      }),
    )

    expect(store.get(stateAtom)).toEqual({ value: 1 })
    expect(result.current.history.stack).toHaveLength(1)
  })
})
