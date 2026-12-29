import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { afterEach, describe, expect, it } from 'vitest'

import { createElement } from 'react'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { editorAtoms } from '../../core/editor-state'
import { useEditorHistoryKeyboard } from '../../core/hotkey'
import { createAction } from '../../core/models/action'
import { ActionLinker } from './ActionLinker'

afterEach(cleanup)

const renderCondition = (kills?: number) => {
  const store = getDefaultStore()
  store.set(editorAtoms.reset)
  store.set(editorAtoms.actions, [createAction({ type: CopilotDocV1.Type.Click, costs: 10, kills })])
  const [actionAtom] = store.get(editorAtoms.actionAtoms)
  render(createElement(ActionLinker, { actionAtom }))
  return { store, actionAtom, input: screen.getByDisplayValue('10') as HTMLInputElement }
}

it('updates pre-delay visibility when a reorder changes the first action', () => {
  const store = getDefaultStore()
  store.set(editorAtoms.reset)
  const first = createAction({ type: CopilotDocV1.Type.Click })
  const second = createAction({ type: CopilotDocV1.Type.Click, intermediatePreDelay: 125 })
  store.set(editorAtoms.actions, [first, second])
  const [, actionAtom] = store.get(editorAtoms.actionAtoms)
  render(createElement(ActionLinker, { actionAtom }))
  expect(screen.getByDisplayValue('125')).toBeTruthy()
  act(() => store.set(editorAtoms.actions, [second, first]))
  expect(screen.queryByDisplayValue('125')).toBeNull()
  act(() => store.set(editorAtoms.actions, [first, second]))
  expect(screen.getByDisplayValue('125')).toBeTruthy()
})

describe('condition value input', () => {
  it.each(['blur', 'Enter'])('keeps a cleared draft local until %s commits the fallback', (event) => {
    const { store, actionAtom, input } = renderCondition()

    fireEvent.change(input, { target: { value: '' } })

    // 字段保持为空（节点仍在），动作里的旧值不被中间态覆盖
    expect(input.value).toBe('')
    expect(store.get(actionAtom).costs).toBe(10)

    if (event === 'blur') fireEvent.blur(input)
    else fireEvent.keyDown(input, { key: 'Enter' })

    expect(store.get(actionAtom).costs).toBe(0)
  })

  it('writes the replacement value typed after clearing', () => {
    const { store, actionAtom, input } = renderCondition()

    fireEvent.change(input, { target: { value: '' } })
    fireEvent.change(input, { target: { value: '7' } })

    expect(input.value).toBe('7')
    expect(store.get(actionAtom).costs).toBe(7)
  })

  it('does not overwrite a value changed externally while empty', () => {
    const { store, actionAtom, input } = renderCondition()

    fireEvent.change(input, { target: { value: '' } })
    // 模拟清空期间发生的撤销/外部修改
    act(() => store.set(actionAtom, (action) => ({ ...action, costs: 5 })))
    fireEvent.blur(input)

    expect(store.get(actionAtom).costs).toBe(5)
  })

  it('discards the empty draft on undo so blur cannot overwrite a redo', () => {
    const { store, actionAtom, input } = renderCondition()
    renderHook(useEditorHistoryKeyboard)
    fireEvent.change(input, { target: { value: '20' } })
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.keyDown(input, { code: 'KeyZ', ctrlKey: true })
    expect(input.value).toBe('10')
    fireEvent.keyDown(input, { code: 'KeyZ', ctrlKey: true, shiftKey: true })
    fireEvent.blur(input)
    expect(store.get(actionAtom).costs).toBe(20)
  })

  it('preserves redo when undo changed a different condition', () => {
    const { store, actionAtom, input } = renderCondition(1)
    renderHook(useEditorHistoryKeyboard)
    fireEvent.change(screen.getByDisplayValue('1'), { target: { value: '2' } })
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.keyDown(input, { code: 'KeyZ', ctrlKey: true })
    expect(store.get(actionAtom).kills).toBe(1)
    fireEvent.blur(input)
    fireEvent.keyDown(input, { code: 'KeyZ', ctrlKey: true, shiftKey: true })
    expect(store.get(actionAtom)).toMatchObject({ kills: 2, costs: 10 })
  })
})
