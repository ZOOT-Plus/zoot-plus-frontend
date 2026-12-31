import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createStore, getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { createStoreWrapper } from '../../../../tests/jotai'
import { i18n, translationsAtom } from '../../../i18n/i18n'
import { CopilotType } from '../../../models/operation'
import { getLocalizedOperatorName, getOperatorConfig } from '../../../models/operator'
import { favOperatorAtom } from '../../../store/useFavOperators'
import { editorAtoms, historyAtom, type EditorGroup } from '../core/editor-state'
import { dehydrateOperation } from '../core/reconciliation'
import { LegacyQuickEditDrawer } from './LegacyQuickEditDrawer'

vi.mock('../../Toaster', () => ({ AppToaster: { show: vi.fn() } }))
afterEach(cleanup)

const labels = i18n.components.editor.operator
const sheet = labels.sheet
const member = { id: 'member', name: '芬', skill: 1, requirements: { level: 40 } }
const squad = { id: 'squad', name: 'noneGrouped', opers: [member] }

async function openSheet(groups: EditorGroup[], type: CopilotType = CopilotType.PRTS) {
  const store = createStore()
  store.set(translationsAtom, getDefaultStore().get(translationsAtom))
  store.set(editorAtoms.groups, groups)
  store.set(editorAtoms.metadata, (prev) => ({ ...prev, type }))
  render(createElement(LegacyQuickEditDrawer), { wrapper: createStoreWrapper(store) })
  fireEvent.click(screen.getByText(labels.EditorSheet.quick_edit))
  await screen.findByPlaceholderText(sheet.SheetGroup.enter_group_name)
  return store
}

it('rejects manual collisions without clearing members but imports fresh favorite copies', async () => {
  const favorite = { name: squad.name, opers: [getOperatorConfig(member)] }
  localStorage.setItem('zoot-plus-fav-groups', JSON.stringify([favorite]))
  const store = await openSheet([squad])
  const input = screen.getByPlaceholderText(sheet.SheetGroup.enter_group_name)
  fireEvent.change(input, { target: { value: squad.name } })
  fireEvent.click(screen.getByTitle(sheet.SheetGroup.add))
  expect(store.get(editorAtoms.groups)).toEqual([squad])
  expect(store.get(historyAtom).index).toBe(0)

  fireEvent.click(screen.getByTitle(sheet.sheetGroup.SheetGroupItem.use_recommended_group))
  const [original, added] = store.get(editorAtoms.groups)
  expect(original).toEqual(squad)
  expect(added).toMatchObject({ ...favorite, name: squad.name + ' (2)' })
  expect(added.opers[0].id).not.toBe(member.id)
})

it('keeps both groups and the displayed name when a rename collides', async () => {
  const other = { id: 'other', name: 'Another', opers: [] }
  const store = await openSheet([squad, other])
  const input = screen.getByPlaceholderText(other.name) as HTMLInputElement
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: squad.name } })
  fireEvent.submit(input.form!)
  await waitFor(() => expect(input.value || input.placeholder).toBe(other.name))
  expect(store.get(editorAtoms.groups)).toEqual([squad, other])
  expect(store.get(historyAtom).index).toBe(0)
})

it('moves by ID even between same-name video groups and undoes in one step', async () => {
  const target = { id: 'target', name: squad.name, opers: [] }
  const store = await openSheet([squad, target], CopilotType.VIDEO)
  const editor = sheet.sheetGroup.SheetOperatorEditor
  fireEvent.click(screen.getAllByTitle(editor.edit_operator_info)[1])
  fireEvent.click(await screen.findByTitle(editor.select_all))
  fireEvent.submit(screen.getByText(editor.confirm).closest('form')!)
  expect(store.get(editorAtoms.groups)).toEqual([
    { ...squad, opers: [] },
    { ...target, opers: [member] },
  ])
  expect(store.get(historyAtom).index).toBe(1)
  act(() => store.set(historyAtom, (prev) => ({ ...prev, index: 0 })))
  expect(store.get(editorAtoms.groups)).toEqual([squad, target])
})

it('keeps a same-identity member in its own group until explicitly deselected', async () => {
  const other = { id: 'other', name: 'Another', opers: [{ ...member, id: 'other-member', skill: 2 }] }
  const store = await openSheet([squad, other])
  const editor = sheet.sheetGroup.SheetOperatorEditor
  fireEvent.click(screen.getAllByTitle(editor.edit_operator_info)[0])
  await screen.findByText(editor.confirm)
  const [current, incoming] = screen
    .getAllByRole('button', { name: getLocalizedOperatorName(member.name) })
    .filter((el) => el.closest('[data-popover]'))
  expect(current.getAttribute('aria-pressed')).toBe('true')
  expect(incoming.hasAttribute('disabled')).toBe(true)
  fireEvent.click(current)
  expect(incoming.hasAttribute('disabled')).toBe(false)
  fireEvent.click(incoming)
  fireEvent.submit(screen.getByText(editor.confirm).closest('form')!)
  expect(store.get(editorAtoms.groups)).toEqual([
    { ...squad, opers: other.opers },
    { ...other, opers: [] },
  ])
})

it('edits a group skill in place, keeping its ID and requirements', async () => {
  const store = await openSheet([squad])
  fireEvent.click(screen.getByText(i18n.models.operator.skill_number({ count: 1 })))
  fireEvent.click(await screen.findByText(labels.EditorOperatorSkill.skill_number({ count: 1 })))
  fireEvent.click(await screen.findByText(labels.EditorOperatorSkill.skill_number({ count: 2 })))
  fireEvent.submit(screen.getByText(sheet.SheetOperatorSkillAbout.confirm).closest('form')!)
  await waitFor(() => expect(store.get(editorAtoms.groups)[0].opers).toEqual([{ ...member, skill: 2, skillUsage: 0 }]))
})

it('applies a different favorite in place and unpins only the clicked record', async () => {
  const store = await openSheet([])
  const first = { name: '芬', skill: 1 }
  const second = { name: first.name, skill: 2 }
  act(() => store.set(favOperatorAtom, [first, second]))
  fireEvent.click(screen.getByTitle(sheet.sheetOperator.ProfClassificationWithFilters.favorites))
  const [a, b] = screen.getAllByText(getLocalizedOperatorName(first.name))
  fireEvent.click(a)
  const id = store.get(editorAtoms.operators)[0].id
  fireEvent.click(b)
  expect(store.get(editorAtoms.operators)).toEqual([{ ...second, id }])
  fireEvent.click(screen.getByText(sheet.sheetOperator.ProfClassificationWithFilters.selected))
  expect(screen.getAllByText(getLocalizedOperatorName(first.name))).toHaveLength(1)
  fireEvent.click(screen.getByTitle(sheet.sheetOperator.ProfClassificationWithFilters.favorites))
  fireEvent.click(
    screen.getAllByRole('button', { name: sheet.sheetOperator.SheetOperatorItem.remove_from_favorites })[0],
  )
  fireEvent.click(await screen.findByText(sheet.sheetOperator.SheetOperatorItem.remove_from_favorites))
  expect(store.get(favOperatorAtom)).toEqual([second])
  expect(store.get(editorAtoms.operators)).toEqual([{ ...second, id }])
})

it('selects the page as a single undoable change without catalog fields or grouped duplicates', async () => {
  const store = await openSheet([{ ...squad, opers: [{ id: 'op', name: '风笛' }] }])
  const bulk = sheet.sheetOperator.toolbox.OperatorMutipleSelect
  fireEvent.click(screen.getByTitle(bulk.select_all_operators({ count: 60 })))
  const { opers } = dehydrateOperation(store.get(editorAtoms.operation))
  expect(opers.length).toBeGreaterThan(1)
  expect(opers.some((op) => op.name === '风笛')).toBe(false)
  expect(opers).toEqual(opers.map(getOperatorConfig))
  expect(store.get(historyAtom).index).toBe(1)
})
