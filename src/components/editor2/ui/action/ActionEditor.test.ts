import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it } from 'vitest'

import { i18n } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { findActionType } from '../../../../models/types'
import { editorAtoms } from '../../core/editor-state'
import { ActionEditor } from './ActionEditor'

afterEach(cleanup)

it('keeps the four add buttons in the sequence header and appends from the full menu', async () => {
  const store = getDefaultStore()
  store.set(editorAtoms.reset)
  store.set(editorAtoms.actions, [{ id: 'first', type: CopilotDocV1.Type.Skill, name: '能天使' }])
  render(createElement(ActionEditor))
  const labels = i18n.components.editor2.ActionEditor
  const header = within(screen.getByRole('heading', { name: labels.action_sequence + ' (1)' }).closest('header')!)
  expect(header.getAllByRole('button')).toHaveLength(4)
  fireEvent.click(header.getByRole('button', { name: labels.add_action }))
  fireEvent.click(await screen.findByRole('menuitem', { name: findActionType(CopilotDocV1.Type.Deploy).title() }))
  expect(store.get(editorAtoms.actions)).toMatchObject([{ id: 'first' }, { type: 'Deploy' }])
  expect(header.getByText(labels.action_sequence + ' (2)')).toBeTruthy()
})

it('deploys a candidate from initials, then accepts coordinates and direction without changing focus', async () => {
  const store = getDefaultStore()
  store.set(editorAtoms.reset)
  store.set(editorAtoms.operators, [{ id: 'solo', name: '能天使' }])
  render(createElement(ActionEditor))
  fireEvent.click(screen.getByText(findActionType(CopilotDocV1.Type.Deploy).shortTitle()))
  const input = await screen.findByPlaceholderText(i18n.components.editor2.OperatorSelect.search_operator)
  fireEvent.change(input, { target: { value: 'nts' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  fireEvent.keyUp(input, { key: 'Enter' })

  const [action] = store.get(editorAtoms.actions)
  expect(action).toMatchObject({ type: 'Deploy', name: '能天使', direction: 'None' })
  expect(store.get(editorAtoms.activeActionIdAtom)).toBe(action.id)
  expect(store.get(editorAtoms.selectorPanelMode)).toBe('map')
  const [x, y] = screen.getAllByRole('spinbutton')
  await waitFor(() => expect(document.activeElement).toBe(x))
  fireEvent.change(x, { target: { value: '6' } })
  fireEvent.change(y, { target: { value: '3' } })
  fireEvent.keyDown(y, { key: 'w' })
  fireEvent.keyDown(y, { key: 'a', ctrlKey: true })
  fireEvent.keyDown(y, { key: 'd', isComposing: true })
  expect(store.get(editorAtoms.actions)).toMatchObject([{ location: [6, 3], direction: 'Up' }])
  fireEvent.keyDown(y, { key: 'x' })
  expect(store.get(editorAtoms.actions)[0]).toMatchObject({ direction: 'None' })
  fireEvent.keyDown(y, { key: 'Enter' })
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByPlaceholderText(i18n.components.editor2.OperatorSelect.search_operator),
    ),
  )
  expect(store.get(editorAtoms.actions)).toHaveLength(1)
})

it('keeps the role of the same-name candidate chosen with the arrow keys', async () => {
  const store = getDefaultStore()
  store.set(editorAtoms.reset)
  store.set(editorAtoms.operators, [
    { id: 'medic', name: 'Mon3tr', role: 'Medic' },
    { id: 'token', name: 'Mon3tr', role: 'Token' },
  ])
  render(createElement(ActionEditor))
  fireEvent.click(screen.getByText(findActionType(CopilotDocV1.Type.Skill).shortTitle()))
  const input = await screen.findByPlaceholderText(i18n.components.editor2.OperatorSelect.search_operator)
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })
  fireEvent.keyUp(input, { key: 'Enter' })
  expect(store.get(editorAtoms.actions)).toMatchObject([{ type: 'Skill', name: 'Mon3tr', role: 'Token' }])
})
