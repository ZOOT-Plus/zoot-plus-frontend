import { expect, it } from 'vitest'

import { createGroup } from '../../models/group'

it('creates an empty group with a fresh ID and an optional name', () => {
  const group = createGroup()
  const named = createGroup({ name: 'Squad' })
  expect(group).toEqual({ id: expect.any(String), name: '', opers: [] })
  expect(named).toEqual({ id: expect.any(String), name: 'Squad', opers: [] })
  expect(named.id).not.toBe(group.id)
})
