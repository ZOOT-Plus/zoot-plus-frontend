import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { AppToaster } from '../Toaster'
import { useAutosave } from './useAutosave'

const options = { key: 'zoot-plus-editor', interval: 60_000, limit: 20 }

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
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
    window.dispatchEvent(new Event('pagehide'))
    unmount()
  })
  expect(onSave).toHaveBeenCalledExactlyOnceWith('latest', [expect.objectContaining({ v: 'latest' })])
})

it('shows the outgoing draft immediately and retains it after the next document saves', () => {
  function Document({ title }: { title: string }) {
    const { archive } = useAutosave(() => title, options)
    return h('span', null, archive[0]?.v)
  }
  const view = render(h(Document, { key: '1', title: 'first edit' }))
  view.rerender(h(Document, { key: 'new', title: 'next edit' }))
  expect(view.container.textContent).toBe('first edit')
  view.unmount()
  expect(JSON.parse(localStorage.getItem(options.key)!)).toMatchObject([{ v: 'next edit' }, { v: 'first edit' }])
})

it('reports a failed write and retries the unsaved edit without losing the previous draft', () => {
  vi.useFakeTimers()
  const previous = [{ v: 'first', t: 123 }]
  localStorage.setItem(options.key, JSON.stringify(previous))
  const show = vi.spyOn(AppToaster, 'show').mockImplementation(() => {})
  const onSave = vi.fn()
  const { result } = renderHook(() => useAutosave(() => 'second', { ...options, onSave }))
  const write = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
    throw new DOMException('out of space', 'QuotaExceededError')
  })
  act(() => void vi.advanceTimersByTime(options.interval))
  expect(show).toHaveBeenCalledWith({ intent: 'danger', message: expect.stringContaining('out of space') })
  expect(onSave).not.toHaveBeenCalled()
  expect(result.current.archive).toEqual(previous)
  write.mockRestore()
  act(() => void vi.advanceTimersByTime(options.interval))
  expect(result.current.archive).toEqual([{ v: 'second', t: expect.any(Number) }, ...previous])
  expect(onSave).toHaveBeenCalledTimes(1)
})
