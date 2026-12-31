import { act, cleanup, fireEvent, render, within } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { i18n } from '../../../i18n/i18n'
import { createCustomLevel } from '../../../models/level'
import { MAP_ORIGIN } from './connection'
import { MapFrame } from './MapFrame'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('waits for the current map to acknowledge loading and retries a stalled scene with the latest tiles', () => {
  vi.useFakeTimers()
  const renderFrame = (name: string, x: number) =>
    createElement(MapFrame, { level: createCustomLevel(name), activeTiles: [{ x, y: 2 }], title: 'map' })
  // Keep the iframe detached so the test never navigates to the third-party map.
  const container = document.createElement('div')
  const screen = within(container)
  const { rerender } = render(renderFrame('a001_06', 1), { container })
  const frame = () => screen.getByTitle('map') as HTMLIFrameElement
  const ready = (source: Window) =>
    fireEvent(window, new MessageEvent('message', { source, origin: MAP_ORIGIN, data: { type: 'mapReady' } }))
  const stubMap = () => {
    const target = { postMessage: vi.fn() }
    Object.defineProperty(frame(), 'contentWindow', { value: target })
    return target as unknown as Window
  }
  const first = stubMap()
  const check = vi.spyOn(first, 'postMessage')
  fireEvent.load(frame())
  expect(check).toHaveBeenCalledWith(expect.objectContaining({ type: 'checkMap' }), MAP_ORIGIN)
  act(() => {
    vi.advanceTimersByTime(10000)
  })
  fireEvent.click(screen.getByRole('button', { name: i18n.components.Suspensable.retry }))
  expect(frame().src).toContain('/a001_06/scene?retry=1')
  rerender(renderFrame('a001_05', 3))
  const sync = vi.spyOn(stubMap(), 'postMessage')
  ready(first)
  expect(sync).not.toHaveBeenCalled()
  ready(frame().contentWindow!)
  expect(sync).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'setMapState', data: { activeTiles: [{ x: 3, y: 2 }] } }),
    MAP_ORIGIN,
  )
  rerender(renderFrame('a001_05', 5))
  expect(sync).toHaveBeenLastCalledWith(
    expect.objectContaining({ data: { activeTiles: [{ x: 5, y: 2 }] } }),
    MAP_ORIGIN,
  )
  act(() => {
    vi.advanceTimersByTime(10000)
  })
  expect(screen.queryByRole('button')).toBeNull()
})
