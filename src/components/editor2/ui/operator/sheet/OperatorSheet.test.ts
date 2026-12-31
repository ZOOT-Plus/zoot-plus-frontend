import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { createStore, getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { createStoreWrapper } from '../../../../../../tests/jotai'
import { i18n, languageAtom, translationsAtom } from '../../../../../i18n/i18n'
import { favGroupAtom } from '../../../../../store/useFavGroups'
import { favOperatorAtom } from '../../../../../store/useFavOperators'
import { editorAtoms } from '../../../core/editor-state'
import { useFavoriteGroupControls } from '../../../core/models/favorite'
import { OperatorSheet } from './OperatorSheet'

const toaster = vi.hoisted(() => ({ show: vi.fn() }))
vi.mock('../../../../Toaster', () => ({ AppToaster: toaster }))

afterEach(cleanup)

const sheet = i18n.components.editor.operator.sheet

function renderSheet() {
  const store = createStore()
  store.set(translationsAtom, getDefaultStore().get(translationsAtom))
  const wrapper = createStoreWrapper(store)
  render(createElement(OperatorSheet), { wrapper })
  return { store, wrapper }
}

function openFavorites() {
  fireEvent.click(screen.getByTitle(sheet.sheetOperator.ProfClassificationWithFilters.favorites))
}

it('selected profession and branch labels stay in sync with the toolbar', () => {
  const { store } = renderSheet()
  const summary = i18n.components.editor2.OperatorFilterSummary
  act(() => store.set(languageAtom, 'en'))
  const role = screen.getByRole('button', { name: 'Vanguard', pressed: false })
  fireEvent.click(role)
  expect(role.getAttribute('aria-pressed')).toBe('true')
  const branch = screen.getByRole('button', { name: 'Pioneer', pressed: false })
  fireEvent.click(branch)
  expect(branch.getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByText(summary.profession({ name: 'Vanguard' }))).toBeTruthy()
  expect(screen.getByText(summary.sub_profession({ name: 'Pioneer' }))).toBeTruthy()
  act(() => store.set(languageAtom, 'cn'))
  expect(screen.getByText(summary.profession({ name: '先锋' }))).toBeTruthy()
  expect(screen.getByText(summary.sub_profession({ name: '尖兵' }))).toBeTruthy()
})

it('applies a rarity toggle synchronously so a quick reset wins', async () => {
  renderSheet()
  const labels = sheet.sheetOperator.toolbox.OperatorRaritySelect
  fireEvent.click(screen.getByRole('button', { name: labels.display_by_rarity }))
  const six = await screen.findByRole('button', { name: '6', pressed: true })
  fireEvent.click(six)
  expect(six.getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(screen.getByTitle(labels.reset_selection))
  expect(six.getAttribute('aria-pressed')).toBe('true')
})

it('shows a newly saved group even when there are no individual favorites', () => {
  const { store, wrapper } = renderSheet()
  const { result } = renderHook(useFavoriteGroupControls, { wrapper })
  act(() => result.current.addFavoriteGroup({ id: 'g', name: 'Vanguards', opers: [{ id: 'op', name: '芬' }] }))
  expect(toaster.show).toHaveBeenCalledWith(expect.objectContaining({ intent: 'success' }))
  expect(screen.queryByText('Vanguards')).toBeNull()

  openFavorites()
  expect(screen.queryByText('Vanguards')).not.toBeNull()
  expect(screen.queryByText(sheet.SheetNoneData.no_operators)).toBeNull()
  fireEvent.click(screen.getByTitle(i18n.components.editor2.OperatorItem.remove_from_favorites))
  expect(store.get(favGroupAtom)).toEqual([])
  expect(store.get(editorAtoms.groups)).toEqual([])
})

it('always appends independent groups without moving or replacing existing operators', () => {
  const group = { name: 'Vanguards', opers: [{ name: '芬', skill: 1, requirements: { level: 40, potentiality: 2 } }] }
  localStorage.setItem('zoot-plus-fav-groups', JSON.stringify([group]))
  const { store } = renderSheet()
  const existing = { id: 'op', name: '芬', skill: 2 }
  act(() => store.set(editorAtoms.operators, [existing]))
  openFavorites()
  const add = () => fireEvent.click(screen.getByText(group.name))
  add()
  add()
  expect(store.get(editorAtoms.operators)).toEqual([existing])
  const [first, second] = store.get(editorAtoms.groups)
  expect(store.get(editorAtoms.groups)).toMatchObject([group, { ...group, name: 'Vanguards (2)' }])
  expect(first.id).not.toBe(second.id)
  expect(first.opers[0].id).not.toBe(second.opers[0].id)

  act(() => store.set(editorAtoms.groups, [{ ...first, name: 'Edited' }, second]))
  add()
  expect(store.get(editorAtoms.groups)).toMatchObject([{ name: 'Edited' }, second, group])
  expect(store.get(favGroupAtom)).toEqual([group])
})

it('avoids names used by standalone operators and rejects groups with duplicate members', () => {
  const { store } = renderSheet()
  const member = { name: '芬' }
  act(() => {
    store.set(editorAtoms.operators, [{ id: 'op', name: '先锋' }])
    store.set(favGroupAtom, [
      { name: '先锋', opers: [member] },
      { name: 'Invalid', opers: [member, { ...member, skill: 2 }] },
    ])
  })
  openFavorites()
  fireEvent.click(screen.getByText('先锋'))
  fireEvent.click(screen.getByText('Invalid'))
  expect(store.get(editorAtoms.groups)).toMatchObject([{ name: '先锋 (2)', opers: [member] }])
  expect(toaster.show).toHaveBeenLastCalledWith(expect.objectContaining({ intent: 'danger' }))
})

it('uses only the quick-edit group for selection, updates and additions', () => {
  const { store } = renderSheet()
  const favorite = { name: '阿米娅', skill: 2 }
  act(() => {
    store.set(
      editorAtoms.groups,
      ['a', 'b', 'c'].map((id) => ({
        id,
        name: id,
        opers: id === 'c' ? [] : [{ id: id + '1', name: '阿米娅', skill: 1 }],
      })),
    )
    store.set(editorAtoms.activeGroupIdAtom, 'b')
    store.set(favOperatorAtom, [favorite])
  })
  openFavorites()
  fireEvent.click(screen.getByText('Amiya'))
  expect(store.get(editorAtoms.groups).map((g) => g.opers[0]?.skill)).toEqual([1, 2, undefined])
  act(() => store.set(editorAtoms.activeGroupIdAtom, 'c'))
  fireEvent.click(screen.getByText('Amiya'))
  fireEvent.click(screen.getByText('Amiya'))
  expect(store.get(editorAtoms.groups)[2].opers).toMatchObject([favorite])
})

it('prefers an exact group match over changing a different copy outside quick edit', () => {
  const { store } = renderSheet()
  const groups = ['a', 'b'].map((id, i) => ({ id, name: id, opers: [{ id: id + '1', name: '阿米娅', skill: i + 1 }] }))
  act(() => {
    store.set(editorAtoms.groups, groups)
    store.set(favOperatorAtom, [{ name: '阿米娅', skill: 2 }])
  })
  openFavorites()
  fireEvent.click(screen.getByText(sheet.sheetOperator.ProfClassificationWithFilters.selected))
  fireEvent.click(screen.getByText('Amiya'))
  expect(store.get(editorAtoms.groups)).toEqual(groups)
})

it('filters by favorite configuration and keeps the chosen variant on bulk add', () => {
  const { store } = renderSheet()
  const first = { name: '阿米娅', skill: 1, skillUsage: 0, skillTimes: 3 }
  const existing = { ...first, id: 'op' }
  act(() => {
    store.set(editorAtoms.operators, [existing])
    store.set(favOperatorAtom, [first, { name: first.name, skill: 2 }, { name: '芬' }])
  })
  openFavorites()
  expect(screen.queryByText('×3')).toBeNull()
  fireEvent.click(
    screen.getByTitle(sheet.sheetOperator.toolbox.OperatorMutipleSelect.select_all_operators({ count: 3 })),
  )
  expect(store.get(editorAtoms.operators)).toMatchObject([existing, { name: '芬' }])
  fireEvent.click(screen.getByText(sheet.sheetOperator.ProfClassificationWithFilters.selected))
  expect(screen.getAllByText('Amiya')).toHaveLength(1)
})

it('adds only the first favorite per missing identity and shows active skill counts', () => {
  const { store } = renderSheet()
  const first = { name: '阿米娅', skill: 1, skillUsage: 2, skillTimes: 3 }
  act(() => store.set(favOperatorAtom, [first, { name: '阿米娅', skill: 2 }]))
  openFavorites()
  expect(screen.queryByText('×3')).not.toBeNull()
  fireEvent.click(
    screen.getByTitle(sheet.sheetOperator.toolbox.OperatorMutipleSelect.select_all_operators({ count: 2 })),
  )
  expect(store.get(editorAtoms.operators)).toMatchObject([first])
})

it('distinguishes roles when filtering selected operators', () => {
  const { store } = renderSheet()
  act(() => store.set(editorAtoms.operators, [{ id: 'op', name: 'Mon3tr', role: 'Medic' }]))
  fireEvent.click(screen.getByText(sheet.sheetOperator.ProfClassificationWithFilters.selected))
  expect(screen.getAllByText('Mon3tr')).toHaveLength(1)
})

it('adds and updates the exact favorite configuration without deleting a selected operator', () => {
  const { store } = renderSheet()
  const first = { name: '阿米娅', skill: 2, skillUsage: 1, requirements: { level: 50, elite: 2 } }
  const second = { name: '阿米娅', skill: 1 }
  act(() => store.set(favOperatorAtom, [first, second]))
  openFavorites()
  const [a, b] = screen.getAllByText('Amiya')
  fireEvent.click(a)
  const id = store.get(editorAtoms.operators)[0].id
  expect(store.get(editorAtoms.operators)).toEqual([{ id, ...first }])
  fireEvent.click(b)
  fireEvent.click(b)
  expect(store.get(editorAtoms.operators)).toEqual([{ id, ...second }])
  fireEvent.click(screen.getAllByTitle(i18n.components.editor2.OperatorItem.remove_from_favorites)[0])
  expect(store.get(favOperatorAtom)).toEqual([second])
  expect(store.get(editorAtoms.operators)).toEqual([{ id, ...second }])
})

it('updates a matching group member in place', () => {
  const { store } = renderSheet()
  act(() => {
    store.set(editorAtoms.groups, [{ id: 'g', name: 'Group', opers: [{ id: 'op', name: '阿米娅', skill: 1 }] }])
    store.set(favOperatorAtom, [{ name: '阿米娅', skill: 2 }])
  })
  openFavorites()
  fireEvent.click(screen.getByText('Amiya'))
  expect(store.get(editorAtoms.groups)[0].opers).toEqual([{ id: 'op', name: '阿米娅', skill: 2 }])
  expect(store.get(editorAtoms.operators)).toEqual([])
})

it('keeps catalog metadata out of bulk-added favorites and preserves roles', () => {
  const { store } = renderSheet()
  const favorite = { name: 'Mon3tr', role: 'Medic', skill: 1, requirements: { module: 1 } }
  const token = { id: 'token', name: 'Mon3tr', role: 'Token' }
  act(() => {
    store.set(editorAtoms.operators, [token])
    store.set(favOperatorAtom, [favorite])
  })
  openFavorites()
  fireEvent.click(
    screen.getByTitle(sheet.sheetOperator.toolbox.OperatorMutipleSelect.select_all_operators({ count: 1 })),
  )
  expect(store.get(editorAtoms.operators)).toEqual([token, { id: expect.any(String), ...favorite }])
})

it('deletes the clicked operator, not an earlier identical record', () => {
  const { store } = renderSheet()
  const first = { name: '阿米娅', skill: 1 }
  const second = { name: '阿米娅', skill: 2 }
  act(() => store.set(favOperatorAtom, [first, second, { ...first }]))
  openFavorites()
  fireEvent.click(screen.getAllByTitle(i18n.components.editor2.OperatorItem.remove_from_favorites)[2])
  expect(store.get(favOperatorAtom)).toEqual([first, second])
})

it('removes only the pinned group when two favorites share a name', () => {
  const { store } = renderSheet()
  const first = { name: 'Squad', opers: [{ name: '芬', skill: 1 }] }
  const second = { name: 'Squad', opers: [{ name: '芬', skill: 2 }] }
  act(() => store.set(favGroupAtom, [first, second]))
  openFavorites()
  fireEvent.click(screen.getAllByTitle(i18n.components.editor2.OperatorItem.remove_from_favorites)[1])
  expect(store.get(favGroupAtom)).toEqual([first])
  expect(store.get(editorAtoms.groups)).toEqual([])
})

it('keeps normal catalog selection and bulk selection separate from favorite configurations', () => {
  const { store } = renderSheet()
  const name = '艾雅法拉'
  act(() => store.set(favOperatorAtom, [{ name, skill: 1 }]))
  const card = screen.getByAltText(name)
  fireEvent.click(card)
  const [operator] = store.get(editorAtoms.operators)
  expect(operator).toEqual({ id: expect.any(String), name, requirements: expect.any(Object) })
  fireEvent.click(card)
  expect(store.get(editorAtoms.operators)).toEqual([])

  act(() => {
    store.set(editorAtoms.groups, [{ id: 'g', name: 'Group', opers: [] }])
    store.set(editorAtoms.activeGroupIdAtom, 'g')
  })
  fireEvent.click(
    screen.getByTitle(sheet.sheetOperator.toolbox.OperatorMutipleSelect.select_all_operators({ count: 60 })),
  )
  const members = store.get(editorAtoms.groups)[0].opers
  expect(members.find((op) => op.name === name)).toEqual({ ...operator, id: expect.any(String) })
  expect(store.get(editorAtoms.operators)).toEqual([])
})
