import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createStore, getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { createStoreWrapper } from '../../../../../tests/jotai'
import { i18n, translationsAtom } from '../../../../i18n/i18n'
import { favGroupAtom } from '../../../../store/useFavGroups'
import { editorAtoms } from '../../core/editor-state'
import { GroupItem } from './GroupItem'

vi.mock('../../../Toaster', () => ({ AppToaster: { show: vi.fn() } }))
afterEach(cleanup)

const labels = i18n.components.editor2.GroupItem
const first = { name: 'Squad', opers: [{ name: '芬' }, { name: '阿米娅' }] }
const second = { name: 'Squad', opers: [{ name: '芬', skill: 2 }] }

function renderGroup(names: string[]) {
  const store = createStore()
  store.set(translationsAtom, getDefaultStore().get(translationsAtom))
  localStorage.setItem('zoot-plus-fav-groups', JSON.stringify([first, second]))
  store.set(editorAtoms.groups, [{ id: 'g', name: 'Squad', opers: names.map((name, i) => ({ id: 'op' + i, name })) }])
  const baseGroupAtom = store.get(editorAtoms.baseGroupAtoms)[0]
  render(createElement(GroupItem, { baseGroupAtom }), { wrapper: createStoreWrapper(store) })
  return store
}

it('disables only members already in the target group in the add menu', async () => {
  const store = renderGroup(['芬'])
  store.set(editorAtoms.operators, [{ id: 'solo', name: '阿米娅' }])
  fireEvent.click(screen.getByText(labels.add_operator))
  const input = await screen.findByPlaceholderText(i18n.components.editor2.OperatorSelect.add_operator)
  const list = within(await screen.findByRole('listbox'))
  fireEvent.change(input, { target: { value: '芬' } })
  expect((await list.findByAltText('芬')).closest('[aria-disabled="true"]')).not.toBeNull()
  fireEvent.change(input, { target: { value: '阿米娅' } })
  fireEvent.click(await list.findByAltText('阿米娅'))
  expect(store.get(editorAtoms.groups)[0].opers.map((op) => op.name)).toEqual(['芬', '阿米娅'])
  expect(store.get(editorAtoms.operators)).toHaveLength(1)
})

it('adds multiple operators by pinyin without leaving search or creating an alias for a duplicate', async () => {
  const store = renderGroup([])
  fireEvent.click(screen.getByText(labels.add_operator))
  const input = await screen.findByPlaceholderText(i18n.components.editor2.OperatorSelect.add_operator)
  const enter = (value: string, isComposing = false) => {
    fireEvent.change(input, { target: { value } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing })
    fireEvent.keyUp(input, { key: 'Enter' })
  }
  enter('tjn', true)
  expect(store.get(editorAtoms.groups)[0].opers).toHaveLength(0)
  enter('NENGTIANSHI')
  expect(screen.getByPlaceholderText(i18n.components.editor2.OperatorSelect.add_operator)).toBe(input)
  expect((input as HTMLInputElement).value).toBe('')
  enter('tjn')
  enter('tjn')
  expect(store.get(editorAtoms.groups)[0].opers.map((op) => op.name)).toEqual(['能天使', '桃金娘'])
})

it('adds the highlighted match when Enter follows an arrow key before search settles', async () => {
  const store = renderGroup([])
  fireEvent.click(screen.getByText(labels.add_operator))
  const input = await screen.findByPlaceholderText(i18n.components.editor2.OperatorSelect.add_operator)
  fireEvent.change(input, { target: { value: 'nts' } })
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })
  fireEvent.keyUp(input, { key: 'Enter' })
  expect(store.get(editorAtoms.groups)[0].opers.map((op) => op.name)).toEqual(['新约能天使'])
})

it('overwrites only the same-name favorite chosen in the group menu', async () => {
  const store = renderGroup(['阿米娅'])
  fireEvent.click(screen.getByRole('button', { name: labels.group_actions }))
  fireEvent.click(await screen.findByText(labels.add_to_favorites))
  fireEvent.click(await screen.findByRole('button', { name: /#2:/ }))
  expect(store.get(favGroupAtom)).toEqual([first, { name: 'Squad', opers: [{ name: '阿米娅' }] }])
})

it('never matches two identical legacy members to one favorite member', async () => {
  renderGroup(['芬', '芬'])
  fireEvent.click(screen.getByRole('button', { name: labels.group_actions }))
  expect(await screen.findByText(labels.add_to_favorites)).toBeTruthy()
})
