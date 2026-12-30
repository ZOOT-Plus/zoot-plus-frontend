import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement as h } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'

import { i18n } from 'i18n/i18n'
import { authAtom } from 'store/auth'
import { AccountManager } from './AccountManager'

afterEach(() => {
  cleanup()
  getDefaultStore().set(authAtom, {})
})

it('opens the signed-in user’s profile through the router while keeping a real link', async () => {
  getDefaultStore().set(authAtom, { token: 'test', userId: '42', username: 'Alice', activated: true })
  const router = createMemoryRouter([{ path: '*', element: h(AccountManager) }])
  render(h(RouterProvider, { router }))

  fireEvent.click(screen.getByRole('button', { name: 'Alice' }))
  const profile = await screen.findByRole('menuitem', { name: i18n.components.AccountManager.profile })
  expect(profile.getAttribute('href')).toBe('/profile/42')
  expect(fireEvent.click(profile)).toBe(false)
  expect(router.state.location.pathname).toBe('/profile/42')
})
