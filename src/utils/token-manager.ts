import { refreshAccessToken } from 'apis/auth'
import { getDefaultStore } from 'jotai'

import { authAtom, AuthState, fromCredentials } from 'store/auth'
import { InvalidTokenError, NetworkError, TokenExpiredError, UnauthorizedError } from 'utils/error'

let store = getDefaultStore()
let pendingRefresh: { auth: AuthState; promise: Promise<string> } | undefined

function sameCredentials(a: AuthState, b: AuthState) {
  return a.token === b.token && a.refreshToken === b.refreshToken && a.userId === b.userId
}

export const TokenManager = {
  setStore(newStore: typeof store) {
    if (store !== newStore) pendingRefresh = undefined
    store = newStore
  },
  updateAndGetToken() {
    const auth = store.get(authAtom)
    const { token, validBefore, refreshToken, refreshTokenValidBefore } = auth
    if (!token) return Promise.reject(new UnauthorizedError())

    const now = Date.now()
    if (+new Date(validBefore || 0) > now) return Promise.resolve(token)
    if (pendingRefresh && sameCredentials(pendingRefresh.auth, auth)) return pendingRefresh.promise

    const refreshEndTime = +new Date(refreshTokenValidBefore || 0) || 0
    if (!refreshToken || refreshEndTime <= now) {
      store.set(authAtom, {})
      return Promise.reject(new InvalidTokenError())
    }

    const isCurrent = () => pendingRefresh?.promise === promise && sameCredentials(auth, store.get(authAtom))
    const promise: Promise<string> = (async () => {
      try {
        const res = await refreshAccessToken({ refreshToken })
        if (isCurrent()) {
          store.set(authAtom, fromCredentials(res))
          return res.token
        }
      } catch (e) {
        if (e instanceof NetworkError) throw e
        if (isCurrent()) throw new TokenExpiredError()
      }
      // 旧请求不能携带原账户的令牌，也不能让中间件清除新会话。
      throw new UnauthorizedError()
    })().finally(() => {
      if (pendingRefresh?.promise === promise) pendingRefresh = undefined
    })

    pendingRefresh = { auth, promise }
    return promise
  },
}
