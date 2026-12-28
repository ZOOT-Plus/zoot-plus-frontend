import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { Menu, MenuItem } from './Menu'

afterEach(cleanup)

it('leaves arrow keys to the browser and activates the focused menu item with Enter or Space', () => {
  const onClick = vi.fn()
  render(h(Menu, null, h(MenuItem, { text: 'First', onClick }), h(MenuItem, { text: 'Second' })))
  const item = screen.getByRole('menuitem', { name: 'First' })
  item.focus()
  for (const key of ['ArrowDown', 'ArrowUp']) {
    expect(fireEvent.keyDown(item, { key })).toBe(true)
    expect(document.activeElement).toBe(item)
  }
  expect(onClick).not.toHaveBeenCalled()
  for (const key of ['Enter', ' ']) {
    onClick.mockClear()
    expect(fireEvent.keyDown(item, { key })).toBe(false)
    expect(onClick).toHaveBeenCalledOnce()
  }
})

it('keeps role choices between their trigger and Delete in the keyboard order', async () => {
  const choose = vi.fn()
  const remove = vi.fn()
  render(
    h(
      Menu,
      null,
      h(MenuItem, { text: 'Role' }, h(MenuItem, { text: 'Medic', roleStructure: 'listoption', onClick: choose })),
      h(MenuItem, { text: 'Delete', onClick: remove }),
    ),
  )
  const trigger = screen.getByRole('menuitem', { name: 'Role' })
  trigger.focus()
  const option = await screen.findByRole('option', { name: 'Medic' })
  const last = screen.getByRole('menuitem', { name: 'Delete' })
  expect(option.tabIndex).toBe(0)
  expect(trigger.compareDocumentPosition(option) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(option.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  option.focus()
  fireEvent.keyDown(option, { key: 'Enter' })
  expect(choose).toHaveBeenCalledOnce()
  expect(remove).not.toHaveBeenCalled()
})
