import { MaaUserInfoRelationEnum, type PagedDTOMaaUserInfo } from 'zoot-plus-client'
import useSWRInfinite from 'swr/infinite'

import { useViewerId } from '../store/auth'
import { FollowApi } from '../utils/zoot-plus-client'

export type FollowListType = 'following' | 'fans'

export function useFollowList(type: FollowListType | null) {
  const viewer = useViewerId()
  const { data, error, setSize, size, isLoading, isValidating } = useSWRInfinite(
    (index, previous: PagedDTOMaaUserInfo | null) =>
      !type || (previous && !previous.hasNext) ? null : (['followList', type, index + 1, viewer] as const),
    async ([, list, page]) => {
      const api = new FollowApi({ sendToken: 'always', requireData: true })
      const params = { page, size: 20 }
      const response = list === 'following' ? await api.getFollowingList(params) : await api.getFansList(params)
      return response.data!
    },
    { revalidateFirstPage: false, dedupingInterval: 0 },
  )

  return {
    users: data?.flatMap((page) => page.data ?? []) ?? [],
    total: data?.[0]?.total ?? 0,
    hasNext: data?.at(-1)?.hasNext,
    reset: () => {
      if (size > 1) void setSize(1)
    },
    loadMore: () => setSize((n) => n + 1),
    error,
    isLoading,
    isValidating,
  }
}

export async function toggleRelation(followUserId: number, relation?: MaaUserInfoRelationEnum | null) {
  const api = new FollowApi({ sendToken: 'always', validateStatusCode: 'if-object' })
  const { Mutual, Following, FollowedBy, None } = MaaUserInfoRelationEnum
  if (isFollowing(relation)) {
    await api.unfollow({ followUserId })
    return relation === Mutual ? FollowedBy : None
  }
  await api.follow({ followUserId })
  return relation === FollowedBy ? Mutual : Following
}

export function isFollowing(relation?: MaaUserInfoRelationEnum | null): boolean {
  return relation === MaaUserInfoRelationEnum.Following || relation === MaaUserInfoRelationEnum.Mutual
}

export function resolveFollowButtonText(
  labels: {
    mutual: string
    following: string
    followBack: string
    follow: string
  },
  relation?: MaaUserInfoRelationEnum | null,
) {
  switch (relation) {
    case MaaUserInfoRelationEnum.Mutual:
      return labels.mutual
    case MaaUserInfoRelationEnum.Following:
      return labels.following
    case MaaUserInfoRelationEnum.FollowedBy:
      return labels.followBack
    default:
      return labels.follow
  }
}
