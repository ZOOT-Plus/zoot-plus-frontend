import { Button } from 'components/ui/Button'
import { Card, Spinner, Tag } from 'components/ui/Display'
import { ArrowLeftRight, Check, Plus, UserRound } from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { MaaUserInfo } from 'zoot-plus-client'
import { FC } from 'react'

import { useFollowToggle } from '../../hooks/useFollowToggle'
import { useTranslation } from '../../i18n/i18n'
import { authAtom } from '../../store/auth'
import { CardTitle } from '../CardTitle'
import s from './UserProfile.module.css'

interface UserProfileHeaderProps {
  user: MaaUserInfo
}

export const UserProfileHeader: FC<UserProfileHeaderProps> = ({ user }) => {
  const t = useTranslation()
  const auth = useAtomValue(authAtom)
  const isSelf = auth.userId === user.id
  const isLoggedIn = !!auth.token

  const { label, following, isMutual, loading, toggleFollow } = useFollowToggle(user)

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
          aria-disabled={loading || undefined}
          aria-label={label}
          onClick={toggleFollow}
          minimal={following}
          fill
        >
          {loading ? <Spinner size={16} /> : label}
        </Button>
      )}

      {!isLoggedIn && <div className={clsx('muted', s.loginHint)}>{t.components.UserProfile.loginToFollow}</div>}
    </Card>
  )
}
