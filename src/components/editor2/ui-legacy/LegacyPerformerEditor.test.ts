import { Classes } from '@blueprintjs/core'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n/i18n'
import { CopilotDocV1 } from '../../../models/copilot.schema'
import { CopilotType } from '../../../models/operation'
import { editorAtoms, historyAtom } from '../core/editor-state'
import { toMaaOperation } from '../core/reconciliation'
import { editorValidationAtom } from '../core/validation'
import { LegacyOperatorName } from './LegacyOperatorName'
import { LegacyPerformerEditor } from './LegacyPerformerEditor'

vi.mock('../../Toaster', () => ({ AppToaster: { show: vi.fn() } }))
vi.mock('./LegacyQuickEditDrawer', () => ({ LegacyQuickEditDrawer: () => null }))

const store = getDefaultStore()
const labels = i18n.components.editor.operator
const medic = { id: 'medic', name: 'Mon3tr', role: CopilotDocV1.Role.Medic }
const token = { id: 'token', name: 'Mon3tr', role: CopilotDocV1.Role.Token, skill: 0 }
const tokenLabel = 'Mon3tr (' + i18n.models.operator.role.Token + ')'
const edit = (index: number) => fireEvent.click(screen.getAllByTitle(i18n.components.editor.CardOptions.edit)[index])
const save = () => fireEvent.click(screen.getByText(labels.EditorPerformerOperator.save))

beforeEach(() => store.set(editorAtoms.reset))
afterEach(cleanup)

it('validates and exports an operator added with the default unspecified skill', async () => {
  render(createElement(LegacyPerformerEditor))
  const input = screen.getByPlaceholderText(
    labels.EditorOperator.entity_name({ entityName: labels.EditorOperator.operator }),
  )
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: '芬' } })
  fireEvent.click(await screen.findByText('Fang'))
  fireEvent.click(screen.getByText(labels.EditorPerformerOperator.add))
  expect(store.set(editorValidationAtom).entityErrors).toEqual({})
  const [operator] = toMaaOperation(store.get(editorAtoms.operation)).opers
  expect(operator.name).toBe('芬')
  expect(operator).not.toHaveProperty('skill')
  expect(operator).not.toHaveProperty('skill_usage')
})

it('keeps role, skill zero and order when editing inside the second of two same-name video groups', () => {
  store.set(editorAtoms.metadata, (meta) => ({ ...meta, type: CopilotType.VIDEO }))
  store.set(editorAtoms.groups, [
    { id: 'a', name: 'Team', opers: [{ ...token, id: 'other' }] },
    { id: 'b', name: 'Team', opers: [token, medic] },
  ])
  store.set(editorAtoms.actions, [{ id: 'action', type: CopilotDocV1.Type.Skill, name: 'Team' }])
  render(createElement(LegacyPerformerEditor))
  expect(screen.queryByText(new RegExp(labels.EditorPerformer.ungrouped_operators))).toBeNull()
  edit(3)
  expect(screen.getByDisplayValue(tokenLabel)).toBeTruthy()
  expect(screen.getByDisplayValue('#2: Team')).toBeTruthy()
  save()
  expect(store.get(editorAtoms.groups).map((group) => group.opers)).toEqual([
    [{ ...token, id: 'other' }],
    [{ ...token, skillUsage: CopilotDocV1.SkillUsageType.None }, medic],
  ])
})

it('edits a standalone operator in place and clears the old role and skill count', async () => {
  const first = { ...token, skillUsage: CopilotDocV1.SkillUsageType.ReadyToUseTimes, skillTimes: 3 }
  store.set(editorAtoms.operators, [first, medic])
  render(createElement(LegacyPerformerEditor))
  edit(0)
  fireEvent.change(screen.getByDisplayValue('3'), { target: { value: '' } })
  const input = screen.getByDisplayValue(tokenLabel)
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: 'Custom' } })
  const custom = labels.EditorOperator.use_custom_name({ entityName: labels.EditorOperator.operator, query: 'Custom' })
  fireEvent.click(await screen.findByText(custom))
  save()
  expect(store.get(editorAtoms.operators)).toEqual([
    { ...first, name: 'Custom', role: undefined, skillTimes: undefined },
    medic,
  ])
})

it('checks only the selected group ID before moving, without removing the source on a duplicate', async () => {
  store.set(editorAtoms.metadata, (meta) => ({ ...meta, type: CopilotType.VIDEO }))
  store.set(editorAtoms.operators, [token])
  store.set(editorAtoms.groups, [
    { id: 'a', name: 'Team', opers: [medic] },
    { id: 'b', name: 'Team', opers: [{ ...token, id: 'other' }] },
  ])
  render(createElement(LegacyPerformerEditor))
  edit(0)
  const membership = screen.getByPlaceholderText(labels.EditorOperatorGroupSelect.group_name)
  const selectTeam = async (label: string) => {
    fireEvent.focus(membership)
    const menu = within(await screen.findByRole('listbox'))
    fireEvent.click(menu.getByText(label))
  }
  await selectTeam('#2: Team')
  save()
  expect(screen.getByText(labels.EditorPerformer.operator_already_exists)).toBeTruthy()
  expect(store.get(editorAtoms.operators)).toEqual([token])
  expect(store.get(historyAtom).index).toBe(0)
  await selectTeam('#1: Team')
  save()
  expect(store.get(editorAtoms.operators)).toEqual([])
  expect(store.get(editorAtoms.groups).map((group) => group.opers.map((op) => op.id))).toEqual([
    ['medic', 'token'],
    ['other'],
  ])
})

it('does not recreate a group or discard redo when its creation is undone during editing', () => {
  render(createElement(LegacyPerformerEditor))
  fireEvent.click(screen.getByText(labels.EditorPerformerAdd.operator_group))
  fireEvent.change(screen.getByPlaceholderText(labels.EditorPerformerGroup.name_placeholder), {
    target: { value: 'Team' },
  })
  fireEvent.click(screen.getByText(labels.EditorPerformerGroup.add))
  edit(0)
  fireEvent.change(screen.getByDisplayValue('Team'), { target: { value: 'Renamed' } })
  act(() => store.set(historyAtom, (prev) => ({ ...prev, index: 0 })))
  save()
  expect(screen.getByText(labels.EditorPerformer.update_group_not_found)).toBeTruthy()
  expect(store.get(editorAtoms.groups)).toEqual([])
  expect(store.get(historyAtom).index).toBe(0)
  expect(store.get(historyAtom).stack).toHaveLength(2)
})

it('rejects a stale membership instead of using a replacement with the same name', async () => {
  store.set(editorAtoms.operators, [token])
  store.set(editorAtoms.groups, [{ id: 'old', name: 'Team', opers: [] }])
  render(createElement(LegacyPerformerEditor))
  edit(0)
  fireEvent.focus(screen.getByPlaceholderText(labels.EditorOperatorGroupSelect.group_name))
  fireEvent.click(within(await screen.findByRole('listbox')).getByText('Team'))
  act(() => store.set(editorAtoms.groups, [{ id: 'new', name: 'Team', opers: [] }]))
  save()
  expect(screen.getByText(labels.EditorPerformer.update_group_not_found)).toBeTruthy()
  expect(store.get(editorAtoms.operators)).toEqual([token])
  expect(store.get(historyAtom).index).toBe(0)
})

it('checks new group names against standalone operators only for automatic squads', () => {
  store.set(editorAtoms.operators, [medic])
  render(createElement(LegacyPerformerEditor))
  fireEvent.click(screen.getByText(labels.EditorPerformerAdd.operator_group))
  fireEvent.change(screen.getByPlaceholderText(labels.EditorPerformerGroup.name_placeholder), {
    target: { value: medic.name },
  })
  fireEvent.click(screen.getByText(labels.EditorPerformerGroup.add))
  expect(store.get(editorAtoms.groups)).toEqual([])
  act(() => store.set(editorAtoms.metadata, (meta) => ({ ...meta, type: CopilotType.VIDEO })))
  fireEvent.click(screen.getByText(labels.EditorPerformerGroup.add))
  expect(store.get(editorAtoms.groups)).toMatchObject([{ name: medic.name }])
})

it('highlights the first match and follows arrow keys through operators and the custom name', async () => {
  const onChange = vi.fn()
  render(createElement(LegacyOperatorName, { value: { name: '' }, onChange }))
  const input = screen.getByRole('combobox')
  act(() => input.focus())
  fireEvent.change(input, { target: { value: 'Mon3tr' } })
  const list = await screen.findByRole('listbox')
  const highlighted = () => Array.from(list.querySelectorAll('.' + Classes.ACTIVE), (item) => item.textContent)
  await waitFor(() => expect(highlighted()).toEqual(['Mon3tr (' + i18n.models.operator.role.Medic + ')']))
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(highlighted()).toEqual([tokenLabel])
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(highlighted()).toEqual([
    labels.EditorOperator.use_custom_name({ entityName: labels.EditorOperator.operator, query: 'Mon3tr' }),
  ])
  fireEvent.keyDown(input, { key: 'ArrowUp' })
  expect(highlighted()).toEqual([tokenLabel])
  fireEvent.keyDown(input, { key: 'Enter' })
  fireEvent.keyUp(input, { key: 'Enter' })
  expect(onChange).toHaveBeenCalledWith({ name: 'Mon3tr', role: CopilotDocV1.Role.Token })
})

it('returns the selected role, but not the previous role when choosing a group', async () => {
  const onChange = vi.fn()
  render(createElement(LegacyOperatorName, { value: medic, onChange, groups: [{ name: 'Team' }], operators: [token] }))
  const input = screen.getByRole('combobox')
  fireEvent.focus(input)
  const menu = within(await screen.findByRole('listbox'))
  expect(menu.getAllByText(/^Mon3tr /)[0].textContent).toBe(tokenLabel)
  fireEvent.click(menu.getByText(tokenLabel))
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Mon3tr', role: CopilotDocV1.Role.Token })
  fireEvent.focus(input)
  fireEvent.click(await screen.findByText('Team'))
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Team' })
})
