import { act, cleanup, fireEvent, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { useAutosave } from './useAutosave'

const options = { key: 'zoot-plus-editor', interval: 60_000, limit: 20 }

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('reads once on beforeunload after rerenders and keeps saving if navigation is cancelled', () => {
  vi.useFakeTimers()
  const getValue = vi.fn(() => 'draft')
  const { rerender, unmount } = renderHook(() => useAutosave(getValue, options))
  rerender()
  fireEvent(window, new Event('beforeunload'))
  expect(getValue).toHaveBeenCalledTimes(1)

  getValue.mockReturnValue('interval')
  act(() => void vi.advanceTimersByTime(options.interval))
  getValue.mockReturnValue('last edit')
  unmount()
  expect(JSON.parse(localStorage.getItem(options.key)!)).toMatchObject([
    { v: 'last edit' },
    { v: 'interval' },
    { v: 'draft' },
  ])
})

it('cannot overwrite a newer draft from a timer or unload listener after unmount', () => {
  vi.useFakeTimers()
  const getValue = vi.fn(() => 'old')
  const { unmount } = renderHook(() => useAutosave(getValue, options))
  unmount()
  expect(JSON.parse(localStorage.getItem(options.key)!)).toMatchObject([{ v: 'old' }])

  const newer = JSON.stringify([{ v: 'new', t: Date.now() }])
  localStorage.setItem(options.key, newer)
  getValue.mockReturnValue('stale')
  vi.advanceTimersByTime(options.interval)
  expect(localStorage.getItem(options.key)).toBe(newer)
  fireEvent(window, new Event('beforeunload'))
  expect(getValue).toHaveBeenCalledTimes(1)
})

it('uses the latest getter without saving on rerender or duplicating a draft on immediate exit', () => {
  const onSave = vi.fn()
  const { rerender, unmount } = renderHook((value) => useAutosave(() => value, { ...options, onSave }), {
    initialProps: 'first',
  })
  rerender('latest')
  expect(onSave).not.toHaveBeenCalled()
  act(() => {
    window.dispatchEvent(new Event('beforeunload'))
    unmount()
  })
  expect(onSave).toHaveBeenCalledExactlyOnceWith('latest', [expect.objectContaining({ v: 'latest' })])
})
