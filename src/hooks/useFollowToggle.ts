import { type MaaUserInfo, MaaUserInfoRelationEnum } from 'zoot-plus-client'
import { useState } from 'react'
import { useSWRConfig } from 'swr'

import { isFollowing, resolveFollowButtonText, toggleRelation } from '../apis/follow'
import { AppToaster } from '../components/Toaster'
import { useTranslation } from '../i18n/i18n'
import { useViewerId } from '../store/auth'
import { formatError } from '../utils/error'
import { useClearLists } from '../utils/swr'

export function useFollowToggle(user: MaaUserInfo) {
  const t = useTranslation().components.UserProfile
  const userId = useViewerId()
  const { mutate } = useSWRConfig()
  const clearCache = useClearLists()
  const [loading, setLoading] = useState(false)
  // Keep the row and its focus until the list closes, so an unfollow can be undone.
  const [change, setChange] = useState<{ user: MaaUserInfo; relation: MaaUserInfoRelationEnum }>()
  const relation = change?.user === user ? change.relation : user.relation
  const following = isFollowing(relation)

  async function toggleFollow() {
    if (!user.id || !userId || loading) return
    setLoading(true)
    try {
      const next = await toggleRelation(Number(user.id), relation)
      const delta = following ? -1 : 1
      setChange({ user, relation: next })
      AppToaster.show({ intent: 'success', message: following ? t.unfollowSuccess : t.followSuccess })
      const patchCount = (id: string, field: 'fansCount' | 'followingCount') =>
        mutate(
          ['user', id, userId],
          (current?: MaaUserInfo) =>
            current && {
              ...current,
              [field]: Math.max(0, (current[field] ?? 0) + delta),
              relation: field === 'fansCount' ? next : current.relation,
            },
          { revalidate: true },
        )
      const match = (key: string) => key.includes('onlyFollowing:true')
      clearCache('operations', { match })
      clearCache('operationSets', { match })
      await Promise.all([patchCount(user.id, 'fansCount'), patchCount(userId, 'followingCount')])
    } catch (error) {
      AppToaster.show({ intent: 'danger', message: formatError(error) })
    } finally {
      setLoading(false)
    }
  }

  return {
    fansCount: Math.max(0, (user.fansCount ?? 0) + Number(following) - Number(isFollowing(user.relation))),
    following,
    isMutual: relation === MaaUserInfoRelationEnum.Mutual,
    label: resolveFollowButtonText(t, relation),
    loading,
    toggleFollow,
  }
}
