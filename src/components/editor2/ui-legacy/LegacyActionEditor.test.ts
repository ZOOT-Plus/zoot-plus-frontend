import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it } from 'vitest'

import { i18n } from '../../../i18n/i18n'
import { CopilotDocV1 } from '../../../models/copilot.schema'
import { FloatingMapContext } from '../../editor-shared/floatingMap/FloatingMapContext'
import { editorAtoms, historyAtom } from '../core/editor-state'
import { toEditorOperation, toMaaOperation } from '../core/reconciliation'
import { operationForParsing } from '../core/schema'
import { SourceEditorButton } from '../ui/source/SourceEditor'
import { LegacyActionEditor } from './LegacyActionEditor'

const store = getDefaultStore()
const labels = i18n.components.editor.action.EditorActionAdd
const { Type } = CopilotDocV1

afterEach(() => {
  cleanup()
  store.set(editorAtoms.reset)
  store.set(editorAtoms.sourceEditorIsOpen, false)
})

function editFirstAction(actions: unknown[]) {
  store.set(editorAtoms.operation, toEditorOperation(operationForParsing.parse({ actions })))
  render(createElement(LegacyActionEditor), { wrapper: FloatingMapContext })
  fireEvent.click(screen.getAllByTitle(i18n.components.editor.CardOptions.edit)[0])
}

function closeSource(replacement?: string) {
  store.set(editorAtoms.sourceEditorIsOpen, true)
  render(createElement(SourceEditorButton))
  const json = screen.getByDisplayValue(/"actions":/)
  if (replacement) fireEvent.change(json, { target: { value: replacement } })
  fireEvent.keyDown(json, { key: 'Escape' })
  expect(store.get(editorAtoms.sourceEditorIsOpen)).toBe(false)
}

it('updates the same action after closing unchanged JSON, preserving both delays', () => {
  editFirstAction([{ type: Type.Click, location: [5, 2], pre_delay: 100, post_delay: 300 }, { type: Type.SpeedUp }])
  const actions = store.get(editorAtoms.actions)
  closeSource()
  fireEvent.change(screen.getByDisplayValue('5'), { target: { value: '7' } })
  fireEvent.click(screen.getByText(labels.save))
  expect(store.get(editorAtoms.actions)).toEqual([{ ...actions[0], location: [7, 2] }, actions[1]])
  expect(store.get(historyAtom).index).toBe(1)
})

it('discards the active draft when an import replaces its target', () => {
  editFirstAction([{ type: Type.Click, location: [5, 2] }])
  closeSource(JSON.stringify({ actions: [{ type: Type.SpeedUp }] }))
  expect(store.get(editorAtoms.actions)).toMatchObject([{ type: Type.SpeedUp }])
  expect(screen.queryByText(labels.save)).toBeNull()
  expect(screen.queryByDisplayValue('5')).toBeNull()
  expect(store.get(editorAtoms.activeActionIdAtom)).toBeUndefined()
})

it('never appends an edit when a restore removes the target before the form rerenders', () => {
  editFirstAction([{ type: Type.Click, location: [5, 2] }])
  const save = screen.getByText(labels.save)
  act(() => {
    store.set(editorAtoms.reset)
    fireEvent.click(save)
  })
  expect(store.get(editorAtoms.actions)).toEqual([])
  expect(store.get(historyAtom).index).toBe(0)
})

it('does not let a draft overwrite an earlier revision with the same ID after undo', () => {
  editFirstAction([{ type: Type.Click, location: [5, 2] }])
  fireEvent.change(screen.getByDisplayValue('5'), { target: { value: '7' } })
  fireEvent.click(screen.getByText(labels.save))
  fireEvent.click(screen.getByTitle(i18n.components.editor.CardOptions.edit))
  act(() => store.set(historyAtom, (history) => ({ ...history, index: 0 })))
  expect(screen.queryByText(labels.save)).toBeNull()
  expect(screen.queryByDisplayValue('7')).toBeNull()
  expect(store.get(editorAtoms.actions)).toMatchObject([{ location: [5, 2] }])
})

it('omits the coordinate after the last populated axis of an imported tuple is cleared', () => {
  editFirstAction([{ type: Type.Skill, name: '芬', location: [5, null] }])
  fireEvent.change(screen.getByDisplayValue('5'), { target: { value: '' } })
  fireEvent.click(screen.getByText(labels.save))
  expect(toMaaOperation(store.get(editorAtoms.operation)).actions[0]).not.toHaveProperty('location')
})

it('preserves unsaved swipe parameters when selecting the current action type again', async () => {
  editFirstAction([
    { type: Type.Swipe, begin: [217, 205, 34, 35], end: [651, 322, 44, 46], duration: 765, with_pause: true },
  ])
  const original = store.get(editorAtoms.actions)[0]
  fireEvent.change(screen.getByDisplayValue('765'), { target: { value: '820' } })
  const swipe = i18n.models.types.action_type.swipe.title
  fireEvent.click(screen.getByText(swipe, { selector: 'button span' }))
  fireEvent.click(within(await screen.findByRole('listbox')).getByText(swipe))
  fireEvent.click(screen.getByText(labels.save))
  expect(store.get(editorAtoms.actions)).toEqual([{ ...original, duration: 820 }])
})
