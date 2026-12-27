import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { createElement } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { afterEach, expect, it, vi } from 'vitest'

import { i18n } from '../../../../i18n/i18n'
import { SheetGroupContainer } from './SheetGroup'
import { SheetOperatorContainer } from './SheetOperator'
import { SheetProvider, SheetProviderProp } from './SheetProvider'

afterEach(cleanup)
const sheet = i18n.components.editor.operator.sheet.sheetOperator

function renderSheet(overrides: Partial<SheetProviderProp>) {
  const props = {
    existedOperators: [],
    existedGroups: [],
    submitGroup: vi.fn(),
    submitOperator: vi.fn(),
    removeOperator: vi.fn(),
    removeGroup: vi.fn(),
    children: createElement(SheetOperatorContainer),
    ...overrides,
  }
  render(createElement(SheetProvider, props))
}

it('only removes a matching operator once when multiple favorites share its name', () => {
  const opers = [{ name: '阿米娅' }, { name: '芬' }]
  localStorage.setItem('zoot-plus-fav-operator', JSON.stringify([1, 2].map((skill) => ({ name: '阿米娅', skill }))))
  const { result } = renderHook(() => {
    const form = useForm({ defaultValues: { opers } })
    const { remove } = useFieldArray({ control: form.control, name: 'opers' })
    return { get: () => form.getValues('opers'), remove }
  })
  renderSheet({ existedOperators: opers, removeOperator: result.current.remove })
  fireEvent.click(screen.getByTitle(sheet.ProfClassificationWithFilters.favorites))
  fireEvent.click(screen.getByTitle(sheet.toolbox.OperatorMutipleSelect.deselect_all_operators({ count: 2 })))
  expect(result.current.get()).toEqual([{ name: '芬' }])
})

it('only removes the listed role on both single and bulk deselection', () => {
  const medic = { name: 'Mon3tr', role: 'Medic' }
  const token = { name: 'Mon3tr', role: 'Token' }
  const removeOperator = vi.fn()
  localStorage.setItem('zoot-plus-fav-operator', JSON.stringify([medic]))
  renderSheet({ existedOperators: [token, medic], removeOperator })
  fireEvent.click(screen.getByTitle(sheet.ProfClassificationWithFilters.favorites))
  fireEvent.click(screen.getByTitle(sheet.toolbox.OperatorMutipleSelect.deselect_all_operators({ count: 2 })))
  expect(removeOperator).toHaveBeenCalledWith([1])
  fireEvent.click(screen.getByText('Mon3tr'))
  expect(removeOperator).toHaveBeenLastCalledWith(1)
})

it('does not submit group members or catalog fields when selecting all favorites in v1', () => {
  const medic = { name: 'Mon3tr', role: 'Medic', skill: 1 }
  const grouped = { name: '芬' }
  const submitOperator = vi.fn()
  localStorage.setItem('zoot-plus-fav-operator', JSON.stringify([medic, grouped]))
  renderSheet({ existedGroups: [{ name: 'Group', opers: [grouped] }], submitOperator })
  fireEvent.click(screen.getByTitle(sheet.ProfClassificationWithFilters.favorites))
  fireEvent.click(screen.getByTitle(sheet.toolbox.OperatorMutipleSelect.select_all_operators({ count: 2 })))
  expect(submitOperator).toHaveBeenCalledExactlyOnceWith(medic, undefined, true)
})

it('does not offer grouped operators as standalone selections in v1', () => {
  renderSheet({ existedGroups: [{ name: 'Group', opers: [{ name: '阿米娅' }] }] })
  fireEvent.click(screen.getByText(sheet.ProfClassificationWithFilters.selected))
  expect(screen.queryByText('Amiya')).toBeNull()
})

it('unpinning the selected v1 operator leaves other favorite skills intact', async () => {
  const key = 'zoot-plus-fav-operator'
  const variants = [1, 2].map((skill) => ({ name: '阿米娅', skill }))
  localStorage.setItem(key, JSON.stringify(variants))
  renderSheet({ existedOperators: [variants[0]] })
  fireEvent.click(screen.getByText(sheet.ProfClassificationWithFilters.selected))
  fireEvent.click(screen.getByRole('button', { name: sheet.SheetOperatorItem.remove_from_favorites }))
  fireEvent.click(await screen.findByText(sheet.SheetOperatorItem.remove_from_favorites))
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([variants[1]])
})

it('unpins the clicked duplicate favorite in v1 without reordering the others', async () => {
  const key = 'zoot-plus-fav-operator'
  const first = { name: '阿米娅', skill: 1 }
  const second = { name: '阿米娅', skill: 2 }
  localStorage.setItem(key, JSON.stringify([first, second, first]))
  renderSheet({ existedOperators: [first] })
  fireEvent.click(screen.getByTitle(sheet.ProfClassificationWithFilters.favorites))
  fireEvent.click(screen.getAllByRole('button', { name: sheet.SheetOperatorItem.remove_from_favorites }).at(-1)!)
  fireEvent.click(await screen.findByText(sheet.SheetOperatorItem.remove_from_favorites))
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([first, second])
})

it('allows replacing the only saved variant after a skill change in v1', async () => {
  localStorage.setItem('zoot-plus-fav-operator', JSON.stringify([{ name: '阿米娅', skill: 1 }]))
  renderSheet({ existedOperators: [{ name: '阿米娅', skill: 2 }] })
  fireEvent.click(screen.getByTitle(sheet.ProfClassificationWithFilters.favorites))
  fireEvent.click(screen.getByRole('button', { name: sheet.SheetOperatorItem.will_replace_operator }))
  expect(await screen.findByText(sheet.SheetOperatorItem.will_replace_operator)).toBeTruthy()
})

it('unpins just the chosen group when v1 opens same-name favorites', async () => {
  const first = { name: 'Squad', opers: [{ name: '芬' }] }
  const key = 'zoot-plus-fav-groups'
  localStorage.setItem(key, JSON.stringify([first, { name: 'Squad', opers: [{ name: '阿米娅' }] }]))
  renderSheet({ children: createElement(SheetGroupContainer) })
  const unpin = i18n.components.editor.operator.sheet.sheetGroup.SheetGroupItem.remove_from_favorites
  fireEvent.click(screen.getAllByTitle(unpin)[1])
  fireEvent.click(await screen.findByText(unpin))
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([first])
})
