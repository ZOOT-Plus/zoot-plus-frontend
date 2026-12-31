import { cleanup, fireEvent, render } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { FloatingMap } from './FloatingMap'
import { FloatingMapContext } from './FloatingMapContext'

vi.mock('../../../apis/level', () => ({ useLevels: () => ({ data: [] }) }))
vi.mock('./MapFrame', () => ({ MapFrame: () => null }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('fits a restored map to the viewport without persisting temporary dimensions', () => {
  const key = 'zoot-plus-floating-map'
  const preferred = { show: true, width: 800, height: 486, x: 200, y: 100 }
  localStorage.setItem(key, JSON.stringify(preferred))
  vi.stubGlobal('innerWidth', 400)
  vi.stubGlobal('innerHeight', 720)
  const { unmount } = render(h(FloatingMapContext, { children: h(FloatingMap, { stageName: '1-7' }) }))
  const panel = document.querySelector<HTMLElement>('[style*="translate("]')!
  expect(panel.style.width).toBe('400px')
  vi.stubGlobal('innerWidth', 1280)
  fireEvent(window, new Event('resize'))
  expect(panel.style.width).toBe('800px')
  vi.stubGlobal('innerHeight', 270)
  fireEvent(window, new Event('resize'))
  expect(panel.style.height).toBe('270px')
  unmount()
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual(preferred)
})
