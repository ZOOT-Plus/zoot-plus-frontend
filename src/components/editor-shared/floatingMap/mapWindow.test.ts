import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { fitMap, resizeMap, type ResizeEdge } from './mapWindow'

const start = { x: 200, y: 144, width: 480, height: 306 }

beforeEach(() => {
  vi.stubGlobal('innerWidth', 1280)
  vi.stubGlobal('innerHeight', 720)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

it.each<[ResizeEdge, number, number, number, number]>([
  ['n', 0, -36, 136, 108],
  ['e', 64, 0, 200, 144],
  ['s', 0, 36, 200, 144],
  ['w', -64, 0, 136, 108],
  ['ne', 10, -36, 200, 108],
  ['se', 10, 36, 200, 144],
  ['sw', -10, 36, 136, 144],
  ['nw', -10, -36, 136, 108],
])('resizes from %s without moving the opposite anchor or scaling the header', (edge, dx, dy, x, y) => {
  expect(resizeMap(start, edge, dx, dy)).toEqual({ x, y, width: 544, height: 342 })
})

it('limits resizing by both viewport edges and the minimum map height', () => {
  expect(resizeMap(start, 'nw', -2000, -2000)).toEqual({ x: 0, y: 31.5, width: 680, height: 418.5 })
  expect(resizeMap(start, 'se', 2000, 2000)).toEqual({ x: 200, y: 144, width: 960, height: 576 })
  expect(resizeMap(start, 'w', 2000, 0).height).toBe(186)
})

it('keeps dragged and restored windows visible after the viewport shrinks', () => {
  expect(fitMap({ ...start, x: -40, y: 900 })).toEqual({ ...start, x: 0, y: 414 })
  vi.stubGlobal('innerHeight', 270)
  expect(fitMap(start)).toEqual({ x: 200, y: 0, width: 416, height: 270 })
})
