import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { Button } from './Button'
import { MenuDivider, MenuItem } from './Menu'
import { getCreateNewItem, MultiSelect, Select, type SelectProps, Suggest } from './Select'

afterEach(cleanup)

const choices: Pick<SelectProps<string>, 'items' | 'itemDisabled' | 'itemRenderer'> = {
  items: ['Header', 'Medic', 'Token'],
  itemDisabled: (item) => item === 'Header',
  itemRenderer: (item, { handleClick, modifiers }) =>
    modifiers.disabled
      ? h(MenuDivider, { key: item, title: item })
      : h(MenuItem, {
          key: item,
          text: item,
          active: modifiers.active,
          onClick: handleClick,
          selected: item === 'Medic',
        }),
}

it('mounts each option once and commits a fixed choice once, excluding the header', async () => {
  const onItemSelect = vi.fn()
  render(h(Select<string>, { ...choices, filterable: false, onItemSelect }, h(Button, { text: 'Choose' })))
  fireEvent.click(screen.getByText('Choose'))
  expect(await screen.findAllByRole('option')).toHaveLength(2)
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('Medic')
  fireEvent.click(screen.getByText('Token'))
  expect(onItemSelect).toHaveBeenCalledOnce()
  expect(onItemSelect.mock.calls[0][0]).toBe('Token')
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
})

function enter(input: HTMLElement, isComposing = false) {
  fireEvent.keyDown(input, { key: 'Enter', isComposing })
  fireEvent.keyUp(input, { key: 'Enter' })
}

it('keeps selection separate from highlighting and does not commit an IME Enter', async () => {
  const onItemSelect = vi.fn()
  render(h(Suggest<string>, { ...choices, onItemSelect, inputValueRenderer: String, selectedItem: 'Medic' }))
  const input = screen.getByRole('combobox') as HTMLInputElement
  expect(input.value).toBe('Medic')
  fireEvent.focus(input)
  expect(input.placeholder).toBe('Medic')
  enter(input, true)
  expect(onItemSelect).not.toHaveBeenCalled()
  fireEvent.keyDown(input, { key: 'ArrowUp' })
  const highlighted = screen.getByRole('option', { name: 'Token' })
  expect(highlighted.hasAttribute('data-highlighted')).toBe(true)
  expect(input.getAttribute('aria-activedescendant')).toBe(highlighted.id)
  expect(highlighted.getAttribute('aria-selected')).toBe('false')
  enter(input)
  expect(onItemSelect).toHaveBeenCalledOnce()
  expect(onItemSelect.mock.calls[0][0]).toBe('Token')
})

it('retains a controlled custom row and suppresses it when an equal result exists', async () => {
  const onItemSelect = vi.fn()
  const props: SelectProps<string> = {
    ...choices,
    onItemSelect,
    activeItem: getCreateNewItem(),
    createNewItemFromQuery: (query) => query,
    createNewItemRenderer: (query, active, onClick) => h(MenuItem, { text: 'Create ' + query, active, onClick }),
  }
  render(h(Select<string>, props, h(Button, { text: 'Search' })))
  fireEvent.click(screen.getByText('Search'))
  const input = await screen.findByRole('combobox')
  fireEvent.change(input, { target: { value: 'Medic' } })
  expect(screen.queryByText('Create Medic')).toBeNull()
  fireEvent.change(input, { target: { value: '  Custom  ' } })
  expect(screen.getByRole('option', { name: 'Create Custom' }).hasAttribute('data-highlighted')).toBe(true)
  enter(input)
  expect(onItemSelect.mock.calls[0][0]).toBe('Custom')
  expect(onItemSelect.mock.calls[0][1].type).toBe('keyup')
})

it('clears the multi-select search without closing and focuses a tag before removing it', async () => {
  const onItemSelect = vi.fn()
  const onRemove = vi.fn()
  render(
    h(MultiSelect<string>, {
      ...choices,
      onItemSelect,
      onRemove,
      onClear: vi.fn(),
      selectedItems: ['Medic'],
      resetOnSelect: true,
      tagKey: String,
      tagRenderer: String,
    }),
  )
  const input = screen.getByRole('combobox') as HTMLInputElement
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: 'Token' } })
  fireEvent.click(await screen.findByRole('option', { name: 'Token' }))
  expect(onItemSelect).toHaveBeenCalledOnce()
  expect(input.value).toBe('')
  expect(screen.getByRole('listbox')).toBeTruthy()
  fireEvent.keyDown(input, { key: 'Backspace' })
  expect(onRemove).not.toHaveBeenCalled()
  fireEvent.keyDown(input, { key: 'Backspace' })
  expect(onRemove).toHaveBeenCalledWith('Medic')
})
