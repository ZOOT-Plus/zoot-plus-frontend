import { act, render, screen } from '@testing-library/react'
import { createStore, getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { expect, it } from 'vitest'

import { createStoreWrapper } from '../../../../../tests/jotai'
import { translationsAtom } from '../../../../i18n/i18n'
import { editorAtoms } from '../../core/editor-state'
import { type EntityIssue } from '../../core/validation'
import { OperatorEditor } from './OperatorEditor'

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
