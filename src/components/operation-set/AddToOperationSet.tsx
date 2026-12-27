import { Button, ButtonProps } from 'components/ui/Button'
import { Callout, NonIdealState, Tag } from 'components/ui/Display'
import { Checkbox } from 'components/ui/Forms'
import { Dialog } from 'components/ui/Dialog'
import { ToastProps } from 'components/Toaster'
import { CircleAlert, Ellipsis, FolderPlus, Helicopter } from 'lucide-react'
import { addToOperationSet, removeFromOperationSet, useOperationSets } from 'apis/operation-set'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { compact, isEqual } from 'lodash-es'
import { FC, memo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { AppToaster } from 'components/Toaster'
import { OperationSetEditorDialog } from 'components/operation-set/OperationSetEditor'
import { formatError } from 'utils/error'
import { useNetworkState } from 'utils/useNetworkState'

import { useTranslation } from '../../i18n/i18n'
import { authAtom } from '../../store/auth'
import s from './OperationSet.module.css'

interface AddToOperationSetButtonProps extends ButtonProps {
  operationIds: number[]
}

export const AddToOperationSetButton: FC<AddToOperationSetButtonProps> = memo(
  ({ operationIds, ...props }) => {
    const t = useTranslation()
    const [isOpen, setIsOpen] = useState(false)

    return (
      <>
        <Button {...props} disabled={!operationIds.length} onClick={() => setIsOpen(true)} />
        <Dialog
          title={t.components.operationSet.AddToOperationSet.add_to_job_set_title({
            count: operationIds.length,
          })}
          icon={FolderPlus}
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
        >
          <AddToOperationSet operationIds={operationIds} isOpen={isOpen} onSuccess={() => setIsOpen(false)} />
        </Dialog>
      </>
    )
  },
  (prevProps, nextProps) => isEqual(prevProps.operationIds, nextProps.operationIds),
)
AddToOperationSetButton.displayName = 'AddToOperationSetButton'

interface AddToOperationSetProps {
  operationIds: number[]
  isOpen: boolean
  onSuccess: () => void
}

function AddToOperationSet({ operationIds, onSuccess }: AddToOperationSetProps) {
  const t = useTranslation()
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

  const error =
    submitError || listError || (!auth.userId ? t.components.operationSet.AddToOperationSet.not_logged_in : undefined)

  const operationSetList =
    singleOperationId && onlyShowAdded
      ? operationSets?.filter((set) => checkboxOverrides[set.id] ?? set.copilotIds.includes(operationIds[0]))
      : operationSets

  const defaultChecked = (operationSetId: number) =>
    singleOperationId
      ? !!operationSets?.find((set) => set.id === operationSetId && set.copilotIds.includes(singleOperationId))
      : false

  const onSubmit = async () => {
    if (loading || !operationSets?.length) return

    start()

    try {
      const tasks = Object.entries(checkboxOverrides).map(async ([idKey, checked]) => {
        const id = +idKey
        if (isNaN(id)) return undefined

        if (checked && !defaultChecked(id)) {
          await addToOperationSet({
            operationSetId: id,
            operationIds,
          })
          return id
        } else if (!checked && defaultChecked(id)) {
          await removeFromOperationSet({
            operationSetId: id,
            operationIds,
          })
          return id
        }

        return undefined
      })
      const processedIds = compact(await Promise.all(tasks))
      if (processedIds.length) {
        let action: ToastProps['action']

        if (processedIds.length === 1) {
          const search = new URLSearchParams(searchParams)
          search.set('opset', processedIds[0].toString())
          action = {
            text: t.components.operationSet.AddToOperationSet.click_to_view,
            className: s.viewAction,
            onClick: () => navigate({ search: search.toString() }),
          }
        }

        AppToaster.show({
          intent: 'success',
          message: t.components.operationSet.AddToOperationSet.added_to_job_set,
          action,
        })
      }

      finish(null)
      onSuccess()
    } catch (e) {
      finish(e as Error)
    }
  }

  return (
    <>
      <div className={s.picker}>
        {error && (
          <Callout intent="danger" icon={CircleAlert} title={t.components.operationSet.AddToOperationSet.error}>
            {formatError(error)}
          </Callout>
        )}

        {operationSetList?.length === 0 && (
          <NonIdealState
            icon={Helicopter}
            description={
              operationSets?.length === 0
                ? t.components.operationSet.AddToOperationSet.no_job_sets_yet
                : t.components.operationSet.AddToOperationSet.no_added_job_sets_yet
            }
          />
        )}

        <div className={s.setList}>
          {operationSetList?.map(({ id, name, copilotIds, status }) => (
            <div key={id}>
              <Checkbox
                className={clsx(
                  s.setChoice,
                  checkboxOverrides[id] !== undefined && checkboxOverrides[id] !== defaultChecked(id) && s.changed,
                )}
                checked={checkboxOverrides[id] ?? defaultChecked(id)}
                onChange={(e) => {
                  const checked = (e.target as HTMLInputElement).checked
                  setCheckboxOverrides((prev) => ({ ...prev, [id]: checked }))
                }}
              >
                {status === 'PRIVATE' && (
                  <Tag minimal className={s.privateTag}>
                    {t.components.operationSet.AddToOperationSet.private}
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
              text={t.components.operationSet.AddToOperationSet.load_more}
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
            label={t.components.operationSet.AddToOperationSet.show_only_added}
            checked={onlyShowAdded}
            onChange={(e) => setOnlyShowAdded((e.target as HTMLInputElement).checked)}
          />
        )}
        <Button className={s.createSet} onClick={() => setEditorOpen(true)}>
          {t.components.operationSet.AddToOperationSet.create_job_set}
        </Button>
        <Button disabled={!operationSets?.length} loading={loading} intent="primary" onClick={onSubmit}>
          {t.components.operationSet.AddToOperationSet.confirm}
        </Button>
      </div>

      <OperationSetEditorDialog
        isOpen={editorOpen}
        onClose={() => {
          setEditorOpen(false)
          setSize(1)
        }}
      />
    </>
  )
}
