import { cleanup, isInaccessible, render, screen } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it } from 'vitest'

import { OperationRating } from './OperationRating'

const initial = { notEnoughRating: true, ratingRatio: 0, ratingLevel: 0, like: 0, dislike: 0 }

afterEach(cleanup)

function expectVisibleCount(ratio: string) {
  const count = screen.getByText(`Positive / total: ${ratio}`)
  expect(isInaccessible(count)).toBe(false)
  expect(count.checkVisibility({ opacityProperty: true, visibilityProperty: true })).toBe(true)
}

it('shows the positive and total rating counts even when there are not enough ratings', () => {
  const { rerender } = render(h(OperationRating, { operation: initial }))
  expect(screen.getByText('Not enough ratings yet')).toBeTruthy()
  expectVisibleCount('0/0')
  expect(screen.queryByText(/NaN/)).toBeNull()

  rerender(h(OperationRating, { operation: { ...initial, like: 2, dislike: 1 } }))
  expect(screen.getByText('Not enough ratings yet')).toBeTruthy()
  expectVisibleCount('2/3')

  rerender(
    h(OperationRating, {
      operation: { ...initial, notEnoughRating: false, ratingLevel: 7, ratingRatio: 0.7, like: 75, dislike: 25 },
    }),
  )
  expect(screen.queryByText('Not enough ratings yet')).toBeNull()
  expectVisibleCount('75/100')
})

it('preserves the compact list rating layout', () => {
  render(h(OperationRating, { operation: { ...initial, like: 2, dislike: 1 }, layout: 'horizontal' }))
  expect(screen.getByText('Not enough ratings')).toBeTruthy()
  expect(screen.queryByText('Positive / total: 2/3')).toBeNull()
})
