import { Card } from 'components/ui/Display'
import clsx from 'clsx'
import { FC } from 'react'

import s from './FollowList.module.css'

const SkeletonBlock: FC<{ className: string }> = ({ className }) => <div className={clsx('skeleton', className)} />

export const UserCardSkeleton: FC = () => (
  <Card className={s.placeholder}>
    <SkeletonBlock className={s.avatarPlaceholder} />
    <div className={s.detailsPlaceholder}>
      <SkeletonBlock className={s.namePlaceholder} />
      <SkeletonBlock className={s.statsPlaceholder} />
    </div>
    <SkeletonBlock className={s.buttonPlaceholder} />
  </Card>
)

export const UserListSkeleton: FC = () => (
  <div className={s.placeholders}>
    <UserCardSkeleton />
    <UserCardSkeleton />
    <UserCardSkeleton />
  </div>
)
