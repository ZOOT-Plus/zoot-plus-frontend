import { Card, H4 } from 'components/ui/Display'
import { useAtomValue } from 'jotai'
import { MaaUserInfo } from 'zoot-plus-client'
import { FC, useState } from 'react'

import type { FollowListType } from '../../apis/follow'
import { useClearLists } from '../../utils/swr'
import { useTranslation } from '../../i18n/i18n'
import { authAtom } from '../../store/auth'
import { FollowListDialog } from './FollowListDialog'
import s from './UserProfile.module.css'

interface UserStatsCardProps {
  user: MaaUserInfo
  operationCount?: number
}

export const UserStatsCard: FC<UserStatsCardProps> = ({ user, operationCount }) => {
  const t = useTranslation()
  const auth = useAtomValue(authAtom)
  const isSelf = auth.userId === user.id
  const [dialogType, setDialogType] = useState<FollowListType | null>(null)
  const clear = useClearLists()
  const open = (type: FollowListType) => {
    // A previous visit may have ended via a profile link instead of a dismissal.
    clear('followList', { refresh: false })
    setDialogType(type)
  }

  const stats = [
    {
      id: 'following' as const,
      label: t.components.UserStats.following,
      value: user.followingCount ?? 0,
      onClick: isSelf ? () => open('following') : undefined,
    },
    {
      id: 'fans' as const,
      label: t.components.UserStats.fans,
      value: user.fansCount ?? 0,
      onClick: isSelf ? () => open('fans') : undefined,
    },
    {
      id: 'operations' as const,
      label: t.components.UserStats.operations,
      value: operationCount ?? 0,
    },
  ]

  return (
    <>
      <Card className={s.stats}>
        {stats.map((stat) => (
          <button key={stat.id} type="button" disabled={!stat.onClick} onClick={stat.onClick} className={s.stat}>
            <H4 className={s.statValue}>{stat.value}</H4>
            <div className={s.statLabel}>{stat.label}</div>
          </button>
        ))}
      </Card>

      {isSelf && <FollowListDialog type={dialogType} onClose={() => setDialogType(null)} />}
    </>
  )
}
