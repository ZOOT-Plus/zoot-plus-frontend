import { useAtomValue } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { MaaLoginRsp } from 'zoot-plus-client'

export interface AuthState {
  token?: string
  validBefore?: string
  refreshToken?: string
  refreshTokenValidBefore?: string

  activated?: boolean
  role?: string
  userId?: string
  username?: string
}

export const authAtom = atomWithStorage<AuthState>('zoot-plus-auth', {}, undefined, {
  getOnInit: true,
})

// Scope account-dependent reads by identity, never by a token that can rotate.
export function useViewerId() {
  return useAtomValue(authAtom).userId
}

export function fromCredentials(credentials: MaaLoginRsp): AuthState {
  return {
    token: credentials.token,
    validBefore: credentials.validBefore.toISOString(),
    refreshToken: credentials.refreshToken,
    refreshTokenValidBefore: credentials.refreshTokenValidBefore.toISOString(),
    activated: credentials.userInfo.activated,
    userId: credentials.userInfo.id,
    username: credentials.userInfo.userName,
  }
}
