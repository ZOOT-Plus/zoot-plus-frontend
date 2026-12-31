import { act, cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { RelativeTime } from './RelativeTime'
import { formatRelativeTime } from '../utils/times'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('shares the clock until the last time unmounts and never displays the previous timestamp', async () => {
  vi.useFakeTimers()
  const now = Date.now()
  const show = (moment: number) => createElement(RelativeTime, { moment })
  const first = render(show(now))
  const timers = vi.getTimerCount()
  const second = render(show(now))
  expect(vi.getTimerCount()).toBe(timers)
  first.rerender(show(now - 86400000))
  expect(first.container.textContent).toBe(formatRelativeTime(now - 86400000))
  first.unmount()
  await act(async () => {
    vi.advanceTimersByTime(65000)
  })
  expect(second.container.textContent).toBe(formatRelativeTime(now))
  second.unmount()
  expect(vi.getTimerCount()).toBe(0)
})
