import { Button } from 'components/ui/Button'
import { Card } from 'components/ui/Display'
import { MaaUserInfo, MaaUserInfoRelationEnum } from 'zoot-plus-client'
import { FC, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useFollowToggle } from '../hooks/useFollowToggle'
import { resolveFollowButtonText } from '../apis/follow'
import { useTranslation } from '../i18n/i18n'
import s from './UserCard.module.css'

interface UserCardProps {
  user: MaaUserInfo
  showFollowButton?: boolean
}

export const UserCard: FC<UserCardProps> = ({ user, showFollowButton = true }) => {
  const t = useTranslation()
  const navigate = useNavigate()
  const [fansCount, setFansCount] = useState(user.fansCount ?? 0)

  useEffect(() => {
    setFansCount(user.fansCount ?? 0)
  }, [user.fansCount])

  const { relation, following, loading, toggleFollow } = useFollowToggle({
    user,
    onFollowed: () => setFansCount((count) => count + 1),
    onUnfollowed: () => setFansCount((count) => Math.max(count - 1, 0)),
  })

  const isSelf = relation === MaaUserInfoRelationEnum.Self
  const followButtonText = resolveFollowButtonText(t.components.UserProfile, relation)

  return (
    <Card onClick={() => navigate(`/profile/${user.id}`)} className={s.card}>
      <div className={s.identity}>
        <div className={s.avatar}>{user.userName?.[0]?.toUpperCase() ?? '?'}</div>

        <div>
          <div className={s.name}>{user.userName}</div>
          <div className={s.stats}>
            {user.followingCount ?? 0} {t.components.UserStats.following} · {fansCount} {t.components.UserStats.fans}
          </div>
        </div>
      </div>

      {showFollowButton && !isSelf && (
        <Button
          className={s.followButton}
          data-following={following || undefined}
          intent="none"
          loading={loading}
          onClick={(e) => {
            e.stopPropagation()
            toggleFollow()
          }}
        >
          {followButtonText}
        </Button>
      )}
    </Card>
  )
}
