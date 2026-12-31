import { Button } from 'components/ui/Button'
import { Card, Spinner } from 'components/ui/Display'
import { type MaaUserInfo, MaaUserInfoRelationEnum } from 'zoot-plus-client'
import { Link } from 'react-router-dom'

import { useFollowToggle } from '../hooks/useFollowToggle'
import { useTranslation } from '../i18n/i18n'
import s from './UserCard.module.css'

export function UserCard({ user }: { user: MaaUserInfo }) {
  const t = useTranslation().components.UserStats
  const { fansCount, following, label, loading, toggleFollow } = useFollowToggle(user)
  return (
    <Card className={s.card}>
      <Link to={`/profile/${user.id}`} className={s.identity}>
        <span className={s.avatar} aria-hidden>
          {user.userName?.[0]?.toUpperCase() ?? '?'}
        </span>
        <span>
          {user.userName}
          <span className={s.stats}>
            {user.followingCount ?? 0} {t.following} · {fansCount} {t.fans}
          </span>
        </span>
      </Link>
      {user.relation !== MaaUserInfoRelationEnum.Self && (
        <Button
          className={s.followButton}
          data-following={following || undefined}
          intent={following ? 'none' : 'primary'}
          aria-disabled={loading || undefined}
          aria-label={label}
          onClick={toggleFollow}
        >
          {loading ? <Spinner size={16} /> : label}
        </Button>
      )}
    </Card>
  )
}
