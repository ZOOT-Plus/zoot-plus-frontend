import { cleanup, fireEvent, renderHook } from '@testing-library/react'
import { createStore } from 'jotai'
import { afterEach, describe, expect, it } from 'vitest'

import { createStoreWrapper } from '../../../../../tests/jotai'
import { editorAtoms, historyAtom } from '../editor-state'
import { useEditorHistoryKeyboard } from '../hotkey'

afterEach(cleanup)

function addHistoryEntry(store: ReturnType<typeof createStore>) {
  const previousState = store.get(editorAtoms.editor)
  const nextState = {
    ...previousState,
    metadata: { ...previousState.metadata, videoUrl: 'next-state' },
  }
  store.set(historyAtom, (previous) => ({
    ...previous,
    stack: [...previous.stack, { action: 'edit', desc: 'Edit', state: nextState, time: Date.now() }],
    index: previous.stack.length,
  }))
  return { previousState, nextState }
}

describe('useEditorHistoryKeyboard', () => {
  it.each([
    { code: 'KeyZ', shiftKey: true },
    { code: 'KeyY', shiftKey: false },
  ])('handles undo and redo ($code) and prevents native history input', ({ code, shiftKey }) => {
    const store = createStore()
    const { previousState, nextState } = addHistoryEntry(store)
    renderHook(() => useEditorHistoryKeyboard(), {
      wrapper: createStoreWrapper(store),
    })

    const undoEvent = new KeyboardEvent('keydown', {
      code: 'KeyZ',
      ctrlKey: true,
      cancelable: true,
    })
    fireEvent(document, undoEvent)

    expect(undoEvent.defaultPrevented).toBe(true)
    expect(store.get(editorAtoms.editor)).toEqual(previousState)

    const redoEvent = new KeyboardEvent('keydown', {
      code,
      ctrlKey: true,
      shiftKey,
      cancelable: true,
    })
    fireEvent(document, redoEvent)

    expect(redoEvent.defaultPrevented).toBe(true)
    expect(store.get(editorAtoms.editor)).toEqual(nextState)

    const beforeInput = new Event('beforeinput', { cancelable: true })
    Object.defineProperty(beforeInput, 'inputType', { value: 'historyUndo' })
    fireEvent(document, beforeInput)
    expect(beforeInput.defaultPrevented).toBe(true)
  })

  it('leaves native undo available while the source editor is open and removes listeners on unmount', () => {
    const store = createStore()
    const { nextState } = addHistoryEntry(store)
    store.set(editorAtoms.sourceEditorIsOpen, true)
    const { unmount } = renderHook(() => useEditorHistoryKeyboard(), {
      wrapper: createStoreWrapper(store),
    })

    const keyEvent = new KeyboardEvent('keydown', {
      code: 'KeyZ',
      ctrlKey: true,
      cancelable: true,
    })
    const beforeInput = new Event('beforeinput', { cancelable: true })
    Object.defineProperty(beforeInput, 'inputType', { value: 'historyUndo' })
    fireEvent(document, keyEvent)
    fireEvent(document, beforeInput)

    const redo = new KeyboardEvent('keydown', { code: 'KeyY', ctrlKey: true, cancelable: true })
    fireEvent(document, redo)
    expect(redo.defaultPrevented).toBe(false)
    expect(keyEvent.defaultPrevented).toBe(false)
    expect(beforeInput.defaultPrevented).toBe(false)
    expect(store.get(editorAtoms.editor)).toEqual(nextState)

    unmount()
    store.set(editorAtoms.sourceEditorIsOpen, false)
    const afterUnmount = new KeyboardEvent('keydown', {
      code: 'KeyZ',
      ctrlKey: true,
      cancelable: true,
    })
    fireEvent(document, afterUnmount)

    expect(afterUnmount.defaultPrevented).toBe(false)
    expect(store.get(editorAtoms.editor)).toEqual(nextState)
  })
})
