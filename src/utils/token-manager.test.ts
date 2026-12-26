import { getDefaultStore } from 'jotai'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import * as auth from 'apis/auth'
import { AppToaster } from 'components/Toaster'
import { authAtom, fromCredentials } from 'store/auth'
import { UnauthorizedError } from './error'
import { TokenManager } from './token-manager'
import { createConfiguration } from './zoot-plus-client'

const store = getDefaultStore()
const future = new Date(Date.now() + 60_000)
const expired = {
  userId: '1',
  token: 'expired',
  refreshToken: 'refresh',
  refreshTokenValidBefore: future.toISOString(),
}
const refreshed = {
  token: 'renewed',
  validAfter: new Date(),
  validBefore: future,
  refreshToken: 'rotated',
  refreshTokenValidAfter: new Date(),
  refreshTokenValidBefore: future,
  userInfo: { id: '1', userName: 'Alice' },
}
const middleware = createConfiguration({ sendToken: 'optional' }).middleware[0]

beforeEach(() => {
  store.set(authAtom, expired)
})

afterEach(() => {
  store.set(authAtom, {})
  vi.restoreAllMocks()
})

it('discards a refresh that succeeds after logout', async () => {
  vi.spyOn(auth, 'refreshAccessToken').mockResolvedValue(refreshed)
  const pending = TokenManager.updateAndGetToken()
  store.set(authAtom, {})

  await expect(pending).rejects.toBeInstanceOf(UnauthorizedError)
  expect(store.get(authAtom)).toEqual({})
})

it.each([{ token: 'other' }, { refreshToken: 'other' }, { userId: '2' }])(
  'shares only the current refresh when credentials change: %o',
  async (change) => {
    let finish!: (result: typeof refreshed) => void
    const refresh = vi
      .spyOn(auth, 'refreshAccessToken')
      .mockResolvedValueOnce(refreshed)
      .mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
    const old = TokenManager.updateAndGetToken()
    const current = { ...expired, ...change }
    store.set(authAtom, current)
    const pending = TokenManager.updateAndGetToken()

    await expect(old).rejects.toBeInstanceOf(UnauthorizedError)
    expect(store.get(authAtom)).toEqual(current)
    store.set(authAtom, { ...current, username: 'renamed' })
    expect(TokenManager.updateAndGetToken()).toBe(pending)
    const init: RequestInit = {}
    const request = middleware.pre!({ init, url: '/', fetch })
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(refresh).toHaveBeenLastCalledWith({ refreshToken: current.refreshToken })
    const result = { ...refreshed, token: 'new', userInfo: { id: current.userId, userName: 'renamed' } }
    finish(result)
    await expect(pending).resolves.toBe(result.token)
    await request
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer new')
    expect(store.get(authAtom)).toEqual(fromCredentials(result))
  },
)

it.each([
  ['successful refresh', expired],
  ['failed refresh', expired],
  ['invalid token', { token: 'expired' }],
  ['valid token', fromCredentials(refreshed)],
] as const)('protects a new login from an old request (%s)', async (outcome, previous) => {
  store.set(authAtom, previous)
  const refresh = vi.spyOn(auth, 'refreshAccessToken')
  if (outcome === 'failed refresh') refresh.mockRejectedValue(new Error('expired'))
  else refresh.mockResolvedValue(refreshed)
  const warning = vi.spyOn(AppToaster, 'show').mockReturnValue(undefined)
  const init: RequestInit = {}
  const request = middleware.pre!({ init, url: '/', fetch })
  const login = { token: 'new-login', validBefore: future.toISOString(), userId: '2' }
  store.set(authAtom, login)

  await expect(TokenManager.updateAndGetToken()).resolves.toBe(login.token)
  await request
  expect(new Headers(init.headers).has('Authorization')).toBe(false)
  expect(store.get(authAtom)).toEqual(login)
  expect(warning).not.toHaveBeenCalled()
})

it('still clears the current session when its refresh is rejected', async () => {
  vi.spyOn(auth, 'refreshAccessToken').mockRejectedValue(new Error('expired'))
  const warning = vi.spyOn(AppToaster, 'show').mockReturnValue(undefined)
  await middleware.pre!({ init: {}, url: '/', fetch })

  expect(store.get(authAtom)).toEqual({})
  expect(warning).toHaveBeenCalledOnce()
})
