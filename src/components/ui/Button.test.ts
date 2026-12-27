import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { AnchorButton, Button } from './Button'

afterEach(cleanup)

it.each(['button', 'upload', 'link'])('activates %s once on key release', (kind) => {
  const onClick = vi.fn((event) => event.preventDefault())
  render(
    kind === 'button'
      ? createElement(Button, { onClick }, 'Open')
      : createElement(AnchorButton, { href: kind === 'link' ? '/map' : undefined, onClick }, 'Open'),
  )
  const button = screen.getByRole('button')
  expect(button.tabIndex).toBe(0)
  for (const key of ['Enter', ' ']) {
    onClick.mockClear()
    expect(fireEvent.keyDown(button, { key })).toBe(false)
    fireEvent.keyDown(button, { key, repeat: true })
    expect(onClick).not.toHaveBeenCalled()
    expect(button.hasAttribute('data-active')).toBe(true)
    fireEvent.keyUp(button, { key })
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(button.hasAttribute('data-active')).toBe(false)
  }
})

it('respects custom tab order and disables both navigation and activation while unavailable', () => {
  const onClick = vi.fn()
  const props = { href: '/map', tabIndex: 2, onClick }
  const view = render(createElement(AnchorButton, props))
  const button = screen.getByRole('button')
  expect(button.tabIndex).toBe(2)
  fireEvent.keyDown(button, { key: ' ' })
  fireEvent.blur(button)
  fireEvent.keyUp(button, { key: ' ' })
  expect(onClick).not.toHaveBeenCalled()
  expect(button.hasAttribute('data-active')).toBe(false)
  for (const unavailable of [{ disabled: true }, { loading: true }]) {
    view.rerender(createElement(AnchorButton, { ...props, ...unavailable }))
    expect(button.tabIndex).toBe(-1)
    expect(button.hasAttribute('href')).toBe(false)
    fireEvent.keyDown(button, { key: 'Enter' })
    fireEvent.keyUp(button, { key: 'Enter' })
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  }
})
