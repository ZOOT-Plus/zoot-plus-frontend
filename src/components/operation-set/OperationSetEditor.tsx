import { Button } from 'components/ui/Button'
import { Callout, NonIdealState } from 'components/ui/Display'
import { Checkbox, InputGroup, TextArea } from 'components/ui/Forms'
import { Dialog, DialogProps } from 'components/ui/Dialog'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import {
  ArrowDown01,
  ArrowDownAZ,
  ArrowUpDown,
  CircleAlert,
  Clock,
  Folder,
  GripVertical,
  Helicopter,
  Info,
  RotateCcw,
  Save,
} from 'lucide-react'
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable'

import { useOperations } from 'apis/operation'
import {
  createOperationSet,
  updateOperationSet,
  useRefreshOperationSet,
  useRefreshOperationSets,
} from 'apis/operation-set'
import clsx from 'clsx'
import { UpdateCopilotSetRequest } from 'zoot-plus-client'
import { Ref, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Controller, UseFormSetError, useForm } from 'react-hook-form'

import { FormField } from 'components/FormField'
import { AppToaster } from 'components/Toaster'
import { Sortable } from 'components/dnd'
import { Level } from 'models/operation'
import { OperationSet } from 'models/operation-set'
import { formatError } from 'utils/error'

import { useLevels } from '../../apis/level'
import { useTranslation } from '../../i18n/i18n'
import { findLevelByStageName } from '../../models/level'
import s from './OperationSet.module.css'

export function OperationSetEditorLauncher() {
  const t = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button large fill icon={Folder} onClick={() => setIsOpen(true)}>
        {t.components.operationSet.OperationSetEditor.create_job_set}
      </Button>
      <OperationSetEditorDialog isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}

interface OperationSetEditorDialogProps extends DialogProps {
  operationSet?: OperationSet
  isOpen: boolean
  onClose: () => void
}

export function OperationSetEditorDialog({ isOpen, onClose, operationSet, ...props }: OperationSetEditorDialogProps) {
  const t = useTranslation()
  const isEdit = !!operationSet

  const refreshOperationSets = useRefreshOperationSets()
  const refreshOperationSet = useRefreshOperationSet()

  const onSubmit: FormProps['onSubmit'] = async ({ name, description, status, copilotIds }) => {
    const updateInfo = async () => {
      if (isEdit) {
        const params: UpdateCopilotSetRequest['copilotSetUpdateReq'] = {
          id: operationSet!.id,
          name,
          description,
          status,
          copilotIds,
        }

        await updateOperationSet(params)

        AppToaster.show({
          intent: 'success',
          message: t.components.operationSet.OperationSetEditor.update_success,
        })
      } else {
        await createOperationSet({
          name,
          description,
          status,
          operationIds: [],
        })

        AppToaster.show({
          intent: 'success',
          message: t.components.operationSet.OperationSetEditor.create_success,
        })
      }

      refreshOperationSets()

      if (operationSet) {
        refreshOperationSet(operationSet.id)
      }
    }

    await updateInfo()

    onClose()
  }

  return (
    <Dialog
      title={
        isEdit
          ? t.components.operationSet.OperationSetEditor.edit_job_set
          : t.components.operationSet.OperationSetEditor.create_job_set
      }
      icon={Folder}
      className={s.editorDialog}
      isOpen={isOpen}
      onClose={onClose}
      {...props}
    >
      <OperationSetForm key={operationSet?.id} operationSet={operationSet} onSubmit={onSubmit} />
    </Dialog>
  )
}

interface FormProps {
  operationSet?: OperationSet
  onSubmit: (values: FormValues, setError: UseFormSetError<FormValues>) => void | Promise<void>
}

interface FormValues {
  name: string
  description: string
  status: 'PUBLIC' | 'PRIVATE'

  idsToAdd?: number[]
  idsToRemove?: number[]
  copilotIds?: number[]
}

function OperationSetForm({ operationSet, onSubmit }: FormProps) {
  const t = useTranslation()
  const isEdit = !!operationSet

  const operationSelectorRef = useRef<OperationSelectorRef>(null)
  const [globalError, setGlobalError] = useState<string>()

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: operationSet || {
      name: '',
      description: '',
      status: 'PRIVATE',
    },
  })

  const localOnSubmit = handleSubmit(async (values) => {
    try {
      // 方便以后拓展关键字
      const titleHasPersonal = values.name.includes('自用')

      // 标题含“自用”，但未勾选“自用”(status !== PRIVATE) → 提示
      if (titleHasPersonal && values.status !== 'PRIVATE') {
        setGlobalError(t.components.operationSet.OperationSetEditor.personal_use_warning)
        return
      }

      await onSubmit(
        {
          ...values,
          ...operationSelectorRef.current?.getValues(),
        },
        setError,
      )
    } catch (e) {
      console.warn(e)
      setGlobalError(formatError(e))
    }
  })

  return (
    <form className={clsx(s.form, isEdit && s.editing)} onSubmit={localOnSubmit}>
      <div className={s.panes}>
        {isEdit && (
          <div className={s.operations}>
            {operationSet.copilotIds.length > 0 ? (
              <OperationSelector key={operationSet.id} operationSet={operationSet} selectorRef={operationSelectorRef} />
            ) : (
              <NonIdealState
                icon={Helicopter}
                description={
                  <>
                    {t.components.operationSet.OperationSetEditor.no_jobs_yet}
                    <br />
                    {t.components.operationSet.OperationSetEditor.add_from_list}
                  </>
                }
              />
            )}
          </div>
        )}

        <div className={s.fields}>
          <FormField
            label={t.components.operationSet.OperationSetEditor.title}
            field="name"
            control={control}
            error={errors.name}
            ControllerProps={{
              rules: {
                required: t.components.operationSet.OperationSetEditor.title_required,
              },
              render: (renderProps) => <InputGroup {...renderProps.field} value={renderProps.field.value || ''} />,
            }}
          />

          <FormField
            label={t.components.operationSet.OperationSetEditor.description}
            field="description"
            control={control}
            error={errors.description}
            ControllerProps={{
              render: (renderProps) => (
                <TextArea rows={6} {...renderProps.field} value={renderProps.field.value || ''} />
              ),
            }}
          />

          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <Checkbox
                {...field}
                value={undefined}
                checked={field.value === 'PRIVATE'}
                onChange={(e) => field.onChange((e.target as HTMLInputElement).checked ? 'PRIVATE' : 'PUBLIC')}
                label={t.components.operationSet.OperationSetEditor.for_personal_use}
              />
            )}
          />
        </div>
      </div>

      <div className={s.formFooter}>
        {isEdit && (
          <div className={s.saveHint}>
            <Icon icon={Info} /> {t.components.operationSet.OperationSetEditor.click_save}
          </div>
        )}

        <Button
          disabled={isSubmitting}
          intent="primary"
          loading={isSubmitting}
          type="submit"
          icon={Save}
          className={s.save}
        >
          {isEdit
            ? t.components.operationSet.OperationSetEditor.save
            : t.components.operationSet.OperationSetEditor.create}
        </Button>
      </div>

      {globalError && (
        <Callout intent="danger" icon={CircleAlert} title={t.components.operationSet.OperationSetEditor.error}>
          {globalError}
        </Callout>
      )}
    </form>
  )
}

interface OperationSelectorProps {
  operationSet: OperationSet

  // 这个组件做成受控组件的话，输入输出比较难处理，所以做成非受控组件，用 ref 获取值
  selectorRef: Ref<OperationSelectorRef>
}

interface OperationSelectorRef {
  getValues(): {
    copilotIds?: number[]
  }
}

function OperationSelector({ operationSet, selectorRef }: OperationSelectorProps) {
  const t = useTranslation()
  const { operations, error, isValidating, isReachingEnd, setSize } = useOperations({
    operationIds: operationSet.copilotIds,
    revalidateFirstPage: false,
  })
  const { data: levels, isLoading: levelLoading, error: levelError } = useLevels()

  // Membership and ordering must not depend on which detail pages have loaded.
  const [draftOrder, setDraftOrder] = useState(() => [...operationSet.copilotIds])
  const orderedIds = useMemo(() => {
    const currentIds = new Set(operationSet.copilotIds)
    const retainedIds = draftOrder.filter((id) => currentIds.has(id))
    const retained = new Set(retainedIds)
    // Keep local ordering, discard removed members, and append newly added members.
    return [...retainedIds, ...operationSet.copilotIds.filter((id) => !retained.has(id))]
  }, [draftOrder, operationSet.copilotIds])
  const operationsById = useMemo(() => new Map(operations.map((operation) => [operation.id, operation])), [operations])
  const detailsLoading = !error && (!isReachingEnd || isValidating)

  useEffect(() => {
    if (!error && !isValidating && !isReachingEnd) {
      // useOperations loads 50 jobs per page by default, including queries by id.
      void setSize((size) => size + 1).catch(() => undefined)
    }
  }, [error, isValidating, isReachingEnd, setSize])

  const [checkboxOverrides, setCheckboxOverrides] = useState({} as Record<number, boolean>)

  const alreadyAdded = useCallback(
    (operationId: number) => operationSet.copilotIds.includes(operationId),
    [operationSet.copilotIds],
  )

  useImperativeHandle(
    selectorRef,
    () => ({
      getValues() {
        return { copilotIds: orderedIds.filter((id) => checkboxOverrides[id] !== false) }
      },
    }),
    [checkboxOverrides, orderedIds],
  )

  const sensors = useSensors(useSensor(PointerSensor))

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (over && active.id !== over.id) {
      const oldIndex = orderedIds.indexOf(Number(active.id))
      const newIndex = orderedIds.indexOf(Number(over.id))
      if (oldIndex === -1 || newIndex === -1) return

      setDraftOrder(arrayMove(orderedIds, oldIndex, newIndex))
    }
  }

  const sort = (type: 'title' | 'level' | 'id' | 'reverse') => {
    const levelCache: Record<string, Level | undefined> = {}
    if (type === 'reverse') {
      setDraftOrder([...orderedIds].reverse())
      return
    }
    setDraftOrder(
      [...orderedIds].sort((aId, bId) => {
        if (type === 'id') return aId - bId
        const a = operationsById.get(aId)
        const b = operationsById.get(bId)
        if (!a || !b) return a ? -1 : b ? 1 : 0
        if (type === 'title') {
          return a.parsedContent.doc.title.localeCompare(b.parsedContent.doc.title)
        } else if (type === 'level') {
          const aLevel = (levelCache[a.parsedContent.stageName] ??= findLevelByStageName(
            levels,
            a.parsedContent.stageName,
          ))
          const bLevel = (levelCache[b.parsedContent.stageName] ??= findLevelByStageName(
            levels,
            b.parsedContent.stageName,
          ))

          if (aLevel && bLevel) {
            return aLevel.catThree.localeCompare(bLevel.catThree)
          } else if (!aLevel && !bLevel) {
            // 如果两个都是未知关卡，可能是自定义关卡，或者关卡列表加载失败，直接按 stageName 排序
            return a.parsedContent.stageName.localeCompare(b.parsedContent.stageName)
          } else if (!aLevel) {
            // 未知关卡排最后面
            return 1
          } else if (!bLevel) {
            return -1
          }
        }
        return aId - bId
      }),
    )
  }

  return (
    <div>
      <div className={s.sortBar}>
        <Popover
          placement="bottom-start"
          content={
            <Menu>
              <MenuItem
                disabled={levelLoading || detailsLoading || !!error}
                icon={ArrowDownAZ}
                text={
                  t.components.operationSet.OperationSetEditor.sort_by_level +
                  (levelLoading
                    ? ' (' + t.components.operationSet.OperationSetEditor.loading + ')'
                    : levelError
                      ? ' (' + t.components.operationSet.OperationSetEditor.level_load_failed + ')'
                      : '')
                }
                onClick={() => sort('level')}
              />
              <MenuItem
                disabled={detailsLoading || !!error}
                icon={ArrowDownAZ}
                text={t.components.operationSet.OperationSetEditor.sort_by_title}
                onClick={() => sort('title')}
              />
              <MenuItem
                icon={ArrowDown01}
                text={t.components.operationSet.OperationSetEditor.sort_by_id}
                onClick={() => sort('id')}
              />
            </Menu>
          }
        >
          <Button
            small
            minimal
            icon={ArrowUpDown}
            text={t.components.operationSet.OperationSetEditor.quick_sort + '...'}
          />
        </Popover>
        <Button
          small
          minimal
          icon={RotateCcw}
          text={t.components.operationSet.OperationSetEditor.reverse_list}
          onClick={() => sort('reverse')}
        />
      </div>

      {error && (
        <Callout intent="danger" icon={CircleAlert} title={t.components.operationSet.OperationSetEditor.error}>
          {formatError(error)}
        </Callout>
      )}

      {detailsLoading && (
        <Callout intent="primary" icon={Clock} className={s.loading}>
          {t.components.operationSet.OperationSetEditor.loading}
        </Callout>
      )}

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={orderedIds} strategy={verticalListSortingStrategy}>
          {orderedIds.map((id) => (
            <Sortable key={id} id={id}>
              {({ listeners, attributes }) => (
                <div key={id} className={s.operation}>
                  <Icon className={s.dragHandle} icon={GripVertical} {...listeners} {...attributes} />
                  <Checkbox
                    className={clsx(
                      s.operationChoice,
                      checkboxOverrides[id] !== undefined && checkboxOverrides[id] !== alreadyAdded(id) && s.changed,
                    )}
                    checked={checkboxOverrides[id] ?? alreadyAdded(id)}
                    onChange={(e) => {
                      const checked = (e.target as HTMLInputElement).checked
                      setCheckboxOverrides((prev) => ({
                        ...prev,
                        [id]: checked,
                      }))
                    }}
                  >
                    <div className={s.operationId}>{id}:&nbsp;</div>
                    <div className={s.operationTitle}>
                      {operationsById.get(id)?.parsedContent.doc.title ??
                        (detailsLoading
                          ? t.components.operationSet.OperationSetEditor.loading
                          : t.components.operationSet.OperationSetEditor.operation_unavailable)}
                    </div>
                  </Checkbox>
                </div>
              )}
            </Sortable>
          ))}
        </SortableContext>
      </DndContext>
    </div>
  )
}
