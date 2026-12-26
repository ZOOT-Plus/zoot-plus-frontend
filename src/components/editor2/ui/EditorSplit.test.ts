import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ComponentProps, createElement } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { EditorSplit } from './EditorSplit'

beforeEach(() => {
  // happy-dom does not measure panels; zero-width groups defer layout.
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(500)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const props: ComponentProps<typeof EditorSplit> = { orientation: 'horizontal', children: ['left', 'right'] }
const split = createElement(EditorSplit, props)

it('restores anonymous v2 panels and persists keyboard resizing across remounts', () => {
  localStorage.setItem('react-resizable-panels:editor-h', '{"{},{}":{"expandToSizes":{},"layout":[40,60]}}')
  const { unmount } = render(split)
  const separator = screen.getByRole('separator')
  expect(separator.getAttribute('aria-valuenow')).toBe('40')

  fireEvent.keyDown(separator, { key: 'ArrowLeft' })
  expect(separator.getAttribute('aria-valuenow')).toBe('30')
  unmount()
  render(split)
  const restored = screen.getByRole('separator')
  expect(restored.getAttribute('aria-valuenow')).toBe('30')
  fireEvent.keyDown(restored, { key: 'ArrowRight', shiftKey: true })
  expect(restored.getAttribute('aria-valuenow')).toBe('100')
})

it('falls back to equal widths if both saved v2 sizes are zero', () => {
  localStorage.setItem('react-resizable-panels:editor-h', '{"{},{}":{"layout":[0,0]}}')
  render(split)
  expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('50')
})
