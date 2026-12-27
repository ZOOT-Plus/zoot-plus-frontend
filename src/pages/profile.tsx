import { Button, ButtonGroup } from 'components/ui/Button'
import { FileText, Folder } from 'lucide-react'
import { useAtom } from 'jotai'
import { MaaUserInfoRelationEnum } from 'zoot-plus-client'
import { ComponentType, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'

import { OperationList } from 'components/OperationList'
import { OperationSetList } from 'components/OperationSetList'
import { OperationDrawer } from 'components/drawer/OperationDrawer'
import { authAtom } from 'store/auth'

import { useTranslation } from '../i18n/i18n'
import { useUserInfo } from '../apis/user'
import { withSuspensable } from '../components/Suspensable'
import { UserProfileHeader } from '../components/UserProfile/UserProfileHeader'
import { UserStatsCard } from '../components/UserProfile/UserStatsCard'
import { NotFoundError } from '../utils/error'
import s from './profile.module.css'

const _ProfilePage: ComponentType = () => {
  const t = useTranslation()
  const { id } = useParams()
  if (!id) {
    throw new Error(t.pages.profile.invalid_id)
  }

  const { data: userInfo, mutate } = useUserInfo({ userId: id, suspense: true })

  const [authState] = useAtom(authAtom)

  const [listMode, setListMode] = useState<'operation' | 'operationSet'>('operation')
  const [operationCount, setOperationCount] = useState(-1)
  const [operationSetCount, setOperationSetCount] = useState(-1)

  const handleFollowChange = (newRelation: MaaUserInfoRelationEnum) => {
    if (userInfo) {
      mutate(
        {
          ...userInfo,
          relation: newRelation,
          fansCount:
            newRelation === MaaUserInfoRelationEnum.Following || newRelation === MaaUserInfoRelationEnum.Mutual
              ? (userInfo.fansCount ?? 0) + 1
              : Math.max((userInfo.fansCount ?? 0) - 1, 0),
        },
        { revalidate: false },
      )
    }
  }

  return (
    <div className={s.profile}>
      <div className={s.content}>
        <div className={s.tabs}>
          <ButtonGroup className={s.listMode}>
            <Button icon={FileText} active={listMode === 'operation'} onClick={() => setListMode('operation')}>
              {t.pages.profile.tasks}
              {operationCount === -1 ? '' : ` (${operationCount})`}
            </Button>
            <Button icon={Folder} active={listMode === 'operationSet'} onClick={() => setListMode('operationSet')}>
              {t.pages.profile.task_sets}
              {operationSetCount === -1 ? '' : ` (${operationSetCount})`}
            </Button>
          </ButtonGroup>
        </div>

        <div className={s.results}>
          {listMode === 'operation' && (
            <OperationList
              limit={10}
              orderBy="id"
              uploaderId={authState.userId === id ? 'me' : id}
              onUpdate={({ total }) => setOperationCount(total)}
            />
          )}
          {listMode === 'operationSet' && (
            <OperationSetList creatorId={id} onUpdate={({ total }) => setOperationSetCount(total)} />
          )}
        </div>
      </div>
      <div className={s.sidebar}>
        <div className={s.summary}>
          {userInfo && (
            <>
              <UserProfileHeader user={userInfo} onFollowChange={handleFollowChange} />
              <UserStatsCard
                key={userInfo.id}
                user={userInfo}
                operationCount={operationCount >= 0 ? operationCount : undefined}
              />
            </>
          )}
        </div>
      </div>

      <OperationDrawer />
    </div>
  )
}
_ProfilePage.displayName = 'ProfilePage'

export const ProfilePage = withSuspensable(_ProfilePage, {
  errorFallback: ({ error }) => {
    if (error instanceof NotFoundError) {
      return <Navigate to="/404" replace />
    }
    return undefined
  },
})
