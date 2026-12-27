import { Card, H4 } from 'components/ui/Display'
import { useAtomValue } from 'jotai'
import { MaaUserInfo } from 'zoot-plus-client'
import { FC, useState } from 'react'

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
  const [dialogType, setDialogType] = useState<'following' | 'fans' | null>(null)

  const stats = [
    {
      id: 'following' as const,
      label: t.components.UserStats.following,
      value: user.followingCount ?? 0,
      onClick: isSelf ? () => setDialogType('following') : undefined,
    },
    {
      id: 'fans' as const,
      label: t.components.UserStats.fans,
      value: user.fansCount ?? 0,
      onClick: isSelf ? () => setDialogType('fans') : undefined,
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

      <FollowListDialog
        isOpen={dialogType === 'following'}
        onClose={() => setDialogType(null)}
        type="following"
        disabled={!isSelf}
      />
      <FollowListDialog
        isOpen={dialogType === 'fans'}
        onClose={() => setDialogType(null)}
        type="fans"
        disabled={!isSelf}
      />
    </>
  )
}
