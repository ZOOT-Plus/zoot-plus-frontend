import { Button } from 'components/ui/Button'
import { Callout, NonIdealState, Tag } from 'components/ui/Display'
import { Checkbox } from 'components/ui/Forms'
import { Dialog } from 'components/ui/Dialog'
import { CircleAlert, Ellipsis, FolderPlus, Helicopter } from 'lucide-react'
import { changeSetMembership, useOperationSets, useRefreshOperationSets } from 'apis/operation-set'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { AppToaster } from 'components/Toaster'
import { OperationSetEditorDialog } from 'components/operation-set/OperationSetEditor'
import { formatError } from 'utils/error'
import { useNetworkState } from 'utils/useNetworkState'

import { useTranslation } from '../../i18n/i18n'
import { authAtom } from '../../store/auth'
import s from './OperationSet.module.css'

interface AddProps {
  operationIds: number[]
  onClose: () => void
}

export function AddToOperationSetDialog({ isOpen, ...props }: AddProps & { isOpen: boolean }) {
  const t = useTranslation().components.operationSet.AddToOperationSet
  return (
    <Dialog
      title={t.add_to_job_set_title({ count: props.operationIds.length })}
      icon={FolderPlus}
      isOpen={isOpen}
      onClose={props.onClose}
    >
      <AddToOperationSet {...props} />
    </Dialog>
  )
}

function AddToOperationSet({ operationIds, onClose }: AddProps) {
  const t = useTranslation().components.operationSet.AddToOperationSet
  const refresh = useRefreshOperationSets()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const singleOperationId = operationIds.length > 1 ? undefined : operationIds[0]
  const auth = useAtomValue(authAtom)

  const {
    operationSets,
    isReachingEnd,
    isValidating,
    setSize,
    error: listError,
  } = useOperationSets({
    disabled: !auth.userId,
    creatorId: auth.userId,
  })

  const {
    networkState: { loading, error: submitError },
    start,
    finish,
  } = useNetworkState()

  const [editorOpen, setEditorOpen] = useState(false)
  const [onlyShowAdded, setOnlyShowAdded] = useState(false)
  const [checkboxOverrides, setCheckboxOverrides] = useState({} as Record<number, boolean>)

  const error = submitError || listError || (!auth.userId ? t.not_logged_in : undefined)

  const existing = new Set(
    operationSets
      ?.filter((set) => singleOperationId && set.copilotIds.includes(singleOperationId))
      .map((set) => set.id),
  )
  const checked = (id: number) => checkboxOverrides[id] ?? existing.has(id)
  const operationSetList =
    singleOperationId && onlyShowAdded ? operationSets?.filter((set) => checked(set.id)) : operationSets
  const changes = operationSets?.filter(({ id }) => checked(id) !== existing.has(id)) ?? []

  const onSubmit = async () => {
    if (loading || !changes.length) return
    start()
    const results = await Promise.allSettled(
      changes.map(({ id }) => changeSetMembership(id, operationIds, checked(id))),
    )
    const saved: number[] = []
    const pending: Record<number, boolean> = {}
    const failures: string[] = []
    results.forEach((result, i) => {
      const { id, name } = changes[i]
      if (result.status === 'fulfilled') saved.push(id)
      else {
        pending[id] = checked(id)
        failures.push(name + ': ' + formatError(result.reason))
      }
    })
    if (saved.length) refresh(saved)
    if (failures.length) {
      setCheckboxOverrides(pending)
      finish(failures.join('; '))
      return
    }
    const search = new URLSearchParams(searchParams)
    search.set('opset', String(saved[0]))
    AppToaster.show({
      intent: 'success',
      message: t.updated,
      action:
        saved.length === 1
          ? { text: t.click_to_view, className: s.viewAction, onClick: () => navigate({ search: search.toString() }) }
          : undefined,
    })
    finish()
    onClose()
  }

  return (
    <>
      <div className={s.picker}>
        {error && (
          <Callout intent="danger" icon={CircleAlert} title={t.error}>
            {formatError(error)}
          </Callout>
        )}

        {operationSetList?.length === 0 && (
          <NonIdealState
            icon={Helicopter}
            description={operationSets?.length === 0 ? t.no_job_sets_yet : t.no_added_job_sets_yet}
          />
        )}

        <div className={s.setList}>
          {operationSetList?.map(({ id, name, copilotIds, status }) => (
            <div key={id}>
              <Checkbox
                className={clsx(s.setChoice, checked(id) !== existing.has(id) && s.changed)}
                disabled={loading}
                checked={checked(id)}
                onChange={(e) => {
                  const value = e.currentTarget.checked
                  setCheckboxOverrides((prev) => ({ ...prev, [id]: value }))
                }}
              >
                {status === 'PRIVATE' && (
                  <Tag minimal className={s.privateTag}>
                    {t.private}
                  </Tag>
                )}
                {name}
                <span className={s.setSize}>{copilotIds.length}</span>
              </Checkbox>
            </div>
          ))}

          {!isReachingEnd && (
            <Button
              minimal
              small
              loading={isValidating}
              text={t.load_more}
              icon={Ellipsis}
              className={s.loadMore}
              onClick={() => setSize((size) => size + 1)}
            />
          )}
        </div>
      </div>

      <div className={s.divider} />

      <div className={s.pickerFooter}>
        {!!singleOperationId && (
          <Checkbox
            label={t.show_only_added}
            checked={onlyShowAdded}
            onChange={(e) => setOnlyShowAdded((e.target as HTMLInputElement).checked)}
          />
        )}
        <Button className={s.createSet} disabled={loading} onClick={() => setEditorOpen(true)}>
          {t.create_job_set}
        </Button>
        <Button disabled={!changes.length} loading={loading} intent="primary" onClick={onSubmit}>
          {t.confirm}
        </Button>
      </div>

      <OperationSetEditorDialog isOpen={editorOpen} onClose={() => setEditorOpen(false)} />
    </>
  )
}
