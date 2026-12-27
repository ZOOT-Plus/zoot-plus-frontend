import { cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('loads catalog portraits only on approach and stops observing filtered-out operators', async () => {
  let enter!: (target: Element) => void
  const unobserve = vi.fn()
  class Observer extends IntersectionObserver {
    get scrollMargin() {
      return '256px'
    }
    constructor(callback: IntersectionObserverCallback) {
      super(callback)
      enter = (target) => callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this)
    }
    unobserve = unobserve
  }
  vi.stubGlobal('IntersectionObserver', Observer)
  const { OperatorAvatar } = await import('./OperatorAvatar')
  const portrait = (id: string) => createElement(OperatorAvatar, { id, defer: true, sourceSize: 96 })
  const { getByRole, rerender } = render(portrait('first'))
  const first = getByRole('img')
  expect(first.hasAttribute('src')).toBe(false)
  rerender(portrait('second'))
  expect(unobserve).toHaveBeenCalledWith(first)
  const second = getByRole('img')
  enter(second)
  expect(second.getAttribute('src')).toBe('/assets/operator-avatars/webp96/second.webp')
  expect(unobserve).toHaveBeenCalledWith(second)
})
