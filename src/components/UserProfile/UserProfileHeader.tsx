import { Button } from 'components/ui/Button'
import { Card, Tag } from 'components/ui/Display'
import { ArrowLeftRight, Check, Plus, UserRound } from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { MaaUserInfo, MaaUserInfoRelationEnum } from 'zoot-plus-client'
import { FC } from 'react'

import { useFollowToggle } from '../../hooks/useFollowToggle'
import { resolveFollowButtonText } from '../../apis/follow'
import { useTranslation } from '../../i18n/i18n'
import { authAtom } from '../../store/auth'
import { CardTitle } from '../CardTitle'
import s from './UserProfile.module.css'

interface UserProfileHeaderProps {
  user: MaaUserInfo
  onFollowChange?: (newRelation: MaaUserInfoRelationEnum) => void
}

export const UserProfileHeader: FC<UserProfileHeaderProps> = ({ user, onFollowChange }) => {
  const t = useTranslation()
  const auth = useAtomValue(authAtom)
  const isSelf = auth.userId === user.id
  const isLoggedIn = !!auth.token

  const { relation, following, isMutual, loading, toggleFollow } = useFollowToggle({
    user,
    onRelationChange: onFollowChange,
  })

  const followButtonText = resolveFollowButtonText(t.components.UserProfile, relation)

  return (
    <Card className={s.header}>
      <div className={s.identity}>
        <CardTitle icon={UserRound} large>
          {user.userName}
        </CardTitle>

        {user.activated === false && (
          <Tag minimal intent="warning">
            {t.components.UserProfile.notActivated}
          </Tag>
        )}
      </div>

      {!isSelf && isLoggedIn && (
        <Button
          intent={following ? 'none' : 'primary'}
          icon={isMutual ? ArrowLeftRight : following ? Check : Plus}
          loading={loading}
          onClick={toggleFollow}
          minimal={following}
          fill
        >
          {followButtonText}
        </Button>
      )}

      {!isLoggedIn && <div className={clsx('muted', s.loginHint)}>{t.components.UserProfile.loginToFollow}</div>}
    </Card>
  )
}
