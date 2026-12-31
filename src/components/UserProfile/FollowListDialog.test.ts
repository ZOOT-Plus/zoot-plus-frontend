import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement as h } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { SWRConfig } from 'swr'
import { afterEach, expect, it, vi } from 'vitest'

import { authAtom } from '../../store/auth'
import { UserStatsCard } from './UserStatsCard'

const api = vi.hoisted(() => ({ list: vi.fn(), remove: vi.fn() }))
vi.mock('utils/zoot-plus-client', () => ({
  FollowApi: class {
    getFollowingList = api.list
    unfollow = api.remove
  },
}))
vi.mock('components/Toaster', () => ({ AppToaster: { show: vi.fn() } }))

afterEach(() => {
  cleanup()
  getDefaultStore().set(authAtom, {})
  vi.resetAllMocks()
})

it('reads a fresh first page on reopen, without reloading either page on dismissal', async () => {
  getDefaultStore().set(authAtom, { userId: '1' })
  const users = [
    { id: '2', userName: 'One', relation: 'FOLLOWING' },
    { id: '3', userName: 'Two', relation: 'FOLLOWING' },
  ]
  api.list.mockImplementation(({ page }) => ({
    data: { data: users.slice(page - 1, page), total: users.length, hasNext: page < users.length },
  }))
  api.remove.mockImplementation(() => users.shift())
  render(
    h(
      SWRConfig,
      { value: { provider: () => new Map(), dedupingInterval: 60000 } },
      h(MemoryRouter, null, h(UserStatsCard, { user: { id: '1', userName: 'Mine', followingCount: 2 } })),
    ),
  )
  const trigger = screen.getByRole('button', { name: /Following/i })
  fireEvent.click(trigger)
  await screen.findByRole('link', { name: /One/ })
  fireEvent.click(screen.getByRole('button', { name: /Load more/i }))
  await screen.findByRole('link', { name: /Two/ })
  const toggle = screen.getAllByRole('button', { name: /^Following$/i })[0]
  fireEvent.click(toggle)
  await waitFor(() => expect(api.remove).toHaveBeenCalledWith({ followUserId: 2 }))
  fireEvent.click(screen.getByRole('button', { name: /Close/i }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.list).toHaveBeenCalledTimes(2)
  fireEvent.click(trigger)
  await screen.findByRole('link', { name: /Two/ })
  expect(screen.queryByRole('link', { name: /One/ })).toBeNull()
  expect(api.list.mock.calls.map(([params]) => params.page)).toEqual([1, 2, 1])
})
