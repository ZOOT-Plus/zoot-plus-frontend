import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it } from 'vitest'

import { Tab, TabList, TabPanel, Tabs } from './Tabs'

afterEach(cleanup)

function renderTabs() {
  render(
    h(
      Tabs,
      { defaultValue: 'one' },
      h(
        TabList,
        null,
        h(Tab, { value: 'one' }, 'One'),
        h(Tab, { value: 'two' }, 'Two'),
        h(Tab, { value: 'three' }, 'Three'),
      ),
      h(TabPanel, { value: 'one' }, h('input')),
    ),
  )
  return screen.getAllByRole('tab')
}

it('wraps focus on both axes without moving the selected tab stop', () => {
  const [first, second, last] = renderTabs()
  first.focus()
  for (const [key, target] of [
    ['ArrowUp', last],
    ['ArrowRight', first],
    ['ArrowDown', second],
    ['ArrowLeft', first],
  ] as const) {
    expect(fireEvent.keyDown(document.activeElement!, { key })).toBe(false)
    expect(document.activeElement).toBe(target)
    expect(first.getAttribute('aria-selected')).toBe('true')
    expect([first.tabIndex, second.tabIndex, last.tabIndex]).toEqual([0, -1, -1])
  }
  expect(fireEvent.keyDown(first, { key: 'End' })).toBe(true)
  expect(document.activeElement).toBe(first)
})

it('keeps the panel itself out of the tab order before form fields', () => {
  renderTabs()
  expect(screen.getByRole('tabpanel').hasAttribute('tabindex')).toBe(false)
})
