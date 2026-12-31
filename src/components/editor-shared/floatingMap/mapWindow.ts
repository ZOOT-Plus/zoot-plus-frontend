import { clamp } from 'lodash-es'

export interface MapRect {
  x: number
  y: number
  width: number
  height: number
}

export const HEADER_HEIGHT = 36
const ASPECT_RATIO = 16 / 9
const MIN_WIDTH = 150 * ASPECT_RATIO
export const DEFAULT_HEIGHT = 300 + HEADER_HEIGHT
export const DEFAULT_WIDTH = 300 * ASPECT_RATIO

export const resizeEdges = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'] as const
export type ResizeEdge = (typeof resizeEdges)[number]

function maxWidth(width: number, height: number) {
  return Math.max(MIN_WIDTH, Math.min(width, (height - HEADER_HEIGHT) * ASPECT_RATIO))
}

export function fitMap(rect: MapRect) {
  const width = clamp(rect.width, MIN_WIDTH, maxWidth(window.innerWidth, window.innerHeight))
  const height = width / ASPECT_RATIO + HEADER_HEIGHT
  return {
    x: clamp(rect.x, 0, Math.max(0, window.innerWidth - width)),
    y: clamp(rect.y, 0, Math.max(0, window.innerHeight - height)),
    width,
    height,
  }
}

export function resizeMap(rect: MapRect, edge: ResizeEdge, dx: number, dy: number): MapRect {
  // The top and left edges both anchor at the bottom right; corners keep their opposite corner fixed.
  const left = edge.includes('w') || edge === 'n'
  const top = edge.includes('n') || edge === 'w'
  const right = rect.x + rect.width
  const bottom = rect.y + rect.height
  const limit = maxWidth(left ? right : window.innerWidth - rect.x, top ? bottom : window.innerHeight - rect.y)

  // As in the original window, vertical travel drives corner resizing.
  const delta = edge === 'w' || edge === 'e' ? (left ? -dx : dx) : (top ? -dy : dy) * ASPECT_RATIO
  const width = clamp(rect.width + delta, MIN_WIDTH, limit)
  const height = width / ASPECT_RATIO + HEADER_HEIGHT
  return { x: left ? right - width : rect.x, y: top ? bottom - height : rect.y, width, height }
}
