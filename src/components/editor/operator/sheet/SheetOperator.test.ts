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
  fireEvent.click(document.querySelector('[data-icon="pin"]')!)
  fireEvent.click(await screen.findByText(sheet.SheetOperatorItem.remove_from_favorites))
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([variants[1]])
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
