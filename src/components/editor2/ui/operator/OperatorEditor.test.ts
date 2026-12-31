import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { createStore, getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { expect, it } from 'vitest'

import { createStoreWrapper } from '../../../../../tests/jotai'
import { i18n, translationsAtom } from '../../../../i18n/i18n'
import { editorAtoms, historyAtom } from '../../core/editor-state'
import { useHistoryControls } from '../../core/history'
import { type EntityIssue } from '../../core/validation'
import { OperatorEditor } from './OperatorEditor'

it('removes the member from its own group after reordering and restores it on undo', async () => {
  const store = createStore()
  const wrapper = createStoreWrapper(store)
  store.set(translationsAtom, getDefaultStore().get(translationsAtom))
  store.set(editorAtoms.operators, [{ id: 'solo', name: 'Alice' }])
  const first = { id: 'm1', name: 'Bob' }
  const second = { id: 'm2', name: 'Alice' }
  store.set(editorAtoms.groups, [{ id: 'g', name: 'Team', opers: [first, second] }])
  const { unmount } = render(createElement(OperatorEditor), { wrapper })
  const history = renderHook(() => useHistoryControls(historyAtom), { wrapper })
  act(() => store.set(editorAtoms.groups, [{ id: 'g', name: 'Team', opers: [second, first] }]))
  fireEvent.click(screen.getAllByRole('heading', { name: 'Alice' })[1])
  fireEvent.click(await screen.findByText(i18n.common.delete))
  expect(store.get(editorAtoms.groups)[0].opers).toEqual([first])
  expect(store.get(editorAtoms.operators)).toEqual([{ id: 'solo', name: 'Alice' }])
  act(() => history.result.current.undo())
  expect(store.get(editorAtoms.groups)[0].opers).toEqual([second, first])
  history.unmount()
  unmount()
})

it('combines validation for standalone and grouped operators without leaking action errors', () => {
  const store = createStore()
  store.set(translationsAtom, getDefaultStore().get(translationsAtom))
  store.set(editorAtoms.operators, [{ id: 'solo', name: 'Alice' }])
  store.set(editorAtoms.groups, [{ id: 'group', name: 'Squad', opers: [{ id: 'member', name: 'Bob' }] }])
  const issue = (entityId: string, message: string): EntityIssue => ({ code: 'custom', path: [], entityId, message })
  store.set(editorAtoms.entityErrors, { solo: [issue('solo', 'Bad level')], action: [issue('action', 'Bad delay')] })
  store.set(editorAtoms.entityWarnings, { member: [issue('member', 'Bad skill')], solo: [issue('solo', 'Bad module')] })
  store.set(editorAtoms.errorsVisible, true)
  const { unmount } = render(createElement(OperatorEditor), { wrapper: createStoreWrapper(store) })
  expect(screen.getByText(/Alice.*Bad level/)).toBeTruthy()
  expect(screen.getByText(/Alice.*Bad module/)).toBeTruthy()
  expect(screen.getByText(/Bob.*Bad skill/)).toBeTruthy()
  expect(screen.queryByText(/Bad delay/)).toBeNull()
  act(() => store.set(editorAtoms.errorsVisible, false))
  expect(screen.queryByText(/Bad level|Bad module|Bad skill/)).toBeNull()
  unmount()
})
