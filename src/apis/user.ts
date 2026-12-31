import useSWR from 'swr'

import { useViewerId } from 'store/auth'
import { MaaUserInfo } from 'zoot-plus-client'

import { UserApi } from '../utils/zoot-plus-client'

async function getUserInfo(userId: string): Promise<MaaUserInfo> {
  const res = await new UserApi({
    sendToken: 'optional',
    requireData: true,
  }).getUserInfo({ userId })

  return res.data
}

export function useUserInfo({ userId, suspense }: { userId?: string; suspense?: boolean }) {
  const viewer = useViewerId()
  return useSWR(userId ? ['user', userId, viewer] : null, ([, id]) => getUserInfo(id), { suspense })
}

export function useUserSearch({ keyword }: { keyword?: string }) {
  return useSWR(
    keyword ? ['userSearch', keyword] : null,
    async ([, keyword]) => {
      const res = await new UserApi({
        sendToken: 'never',
        requireData: true,
      }).searchUsers({
        userName: keyword,
      })
      return res.data
    },
    {
      revalidateOnFocus: false,
      keepPreviousData: true,
    },
  )
}
