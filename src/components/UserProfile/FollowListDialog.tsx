import { useAppendFocus } from 'hooks/useAppendFocus'
import { Button } from 'components/ui/Button'
import { Dialog } from 'components/ui/Dialog'
import { NonIdealState } from 'components/ui/Display'
import { CircleAlert, Ellipsis, Slash, Users } from 'lucide-react'

import { type FollowListType, useFollowList } from '../../apis/follow'
import { useTranslation } from '../../i18n/i18n'
import { UserCard } from '../UserCard'
import { UserListSkeleton } from './UserListSkeleton'
import s from './FollowList.module.css'

export function FollowListDialog({ type, onClose }: { type: FollowListType | null; onClose: () => void }) {
  const t = useTranslation().pages
  const { users, total, error, reset, loadMore, isValidating, hasNext, isLoading } = useFollowList(type)
  const { list, remember } = useAppendFocus<HTMLDivElement>(users.length, isValidating)

  return (
    <Dialog
      title={type && `${t[type].title} (${total})`}
      icon={Users}
      isOpen={!!type}
      onClose={() => {
        reset()
        onClose()
      }}
      className={s.dialog}
    >
      <div className={s.body}>
        {isLoading ? (
          <UserListSkeleton />
        ) : users.length ? (
          <div ref={list} className={s.viewport}>
            {users.map((user) => (
              <UserCard key={user.id} user={user} />
            ))}
          </div>
        ) : error ? (
          <NonIdealState
            icon={CircleAlert}
            title={t.followCommon.error_title}
            description={t.followCommon.error_description}
          />
        ) : (
          type && <NonIdealState icon={Slash} title={t[type].empty_title} description={t[type].empty_description} />
        )}
        {hasNext ? (
          <Button
            loading={isValidating}
            text={t.followCommon.load_more}
            icon={Ellipsis}
            className={s.loadMore}
            large
            fill
            onClick={(event) => {
              remember(event)
              void loadMore()
            }}
          />
        ) : (
          users.length > 0 && <div className={s.endMessage}>{t.followCommon.no_more}</div>
        )}
      </div>
    </Dialog>
  )
}
