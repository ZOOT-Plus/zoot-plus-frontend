import { expect, it } from 'vitest'

import type { Operation } from './operation'
import { getOperationMatchResult, matchesOperationSetModes, type OperatorMatchMode } from './operatorMatcher'

const owned = new Map(
  ['A', 'B'].map((name) => [
    name,
    {
      name,
      level: 1,
      elite: 0,
      rarity: 4,
      masteryLevels: [],
      moduleLevels: {},
    },
  ]),
)

function match(...names: string[]) {
  return getOperationMatchResult(
    {
      parsedContent: { opers: names.map((name) => ({ name, requirements: { level: 2 } })) },
    } as Operation,
    owned,
  )
}

const matches = new Map([
  [1, match()],
  [2, match('missing')],
  [3, match('A', 'B')],
  [4, match('A')],
  [5, match('missing', 'A')],
  [6, match('missing', 'other')],
])

function accepts(ids: number[], ...modes: OperatorMatchMode[]) {
  return matchesOperationSetModes(ids, matches, modes)
}

it('requires ready only when the whole set is ready', () => {
  expect(accepts([1], 'ready')).toBe(true)
  expect(accepts([1], 'borrow', 'train')).toBe(false)
  expect(accepts([1, 2], 'borrow')).toBe(true)
  expect(accepts([1, 3], 'train')).toBe(true)
  expect(accepts([1, 3], 'ready')).toBe(false)
})

it('requires both permissions for combined needs within or across jobs', () => {
  for (const ids of [[2, 3], [3, 2], [5]]) {
    expect(accepts(ids, 'borrow')).toBe(false)
    expect(accepts(ids, 'train')).toBe(false)
    expect(accepts(ids, 'borrow', 'train')).toBe(true)
  }
})

it('allows a separate support unit per battle, including a substitute for one underleveled operator', () => {
  expect(accepts([2, 4], 'borrow')).toBe(true)
  expect(accepts([4], 'train')).toBe(true)
  expect(accepts([3], 'borrow')).toBe(false)
})

it('blocked takes precedence regardless of member order, including empty or inaccessible sets', () => {
  for (const ids of [[], [2, 6], [6, 2], [1, 99]]) {
    expect(accepts(ids, 'blocked')).toBe(true)
    expect(accepts(ids, 'ready', 'borrow', 'train')).toBe(false)
  }
})
