import { Button } from 'components/ui/Button'
import { Checkbox } from 'components/ui/Forms'
import { Tooltip } from 'components/ui/Popover'
import { Upload } from 'lucide-react'
import { isEqual } from 'lodash-es'
import { CopilotSetStatus } from 'zoot-plus-client'
import { ComponentType, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useParams } from 'react-router-dom'

import { withGlobalErrorBoundary } from 'components/GlobalErrorBoundary'
import { OperationEditor } from 'components/editor/OperationEditor'
import { TypeSwitchConfirmAlert, useTypeSwitchConfirm } from 'components/editor/CopilotTypePicker'
import type { CopilotDocV1 } from 'models/copilot.schema'

import { useEditableOperation } from '../apis/operation'
import { withSuspensable } from '../components/Suspensable'
import { AppToaster } from '../components/Toaster'
import { patchOperation, toMaaOperation, withEditorIds, withoutEditorIds } from '../components/editor/converter'
import { SourceEditorButton } from '../components/editor/source/SourceEditorButton'
import { type AutosaveOptions, AutosaveSheet, type FormDraft, useAutosave } from '../components/editor/useAutosave'
import { validateOperation } from '../components/editor/validation'
import { useTranslation } from '../i18n/i18n'
import { toCopilotOperation } from '../models/converter'
import { CopilotType, DEFAULT_MINIMUM_REQUIRED } from '../models/operation'
import { NetworkError, formatError } from '../utils/error'
import s from './create.module.css'

const defaultOperation: CopilotDocV1.Operation = {
  minimumRequired: DEFAULT_MINIMUM_REQUIRED,
  stageName: '',
  // the following fields will immediately be set when passed into useForm, even if they are not set by default.
  // so we manually set them in order to check the dirtiness when determining whether the form should be autosaved.
  actions: [],
  doc: {
    title: '',
  },
  groups: [],
  opers: [],
}

type Saved = FormDraft<CopilotDocV1.Operation>
const defaultSettings = { type: CopilotType.PRTS, videoUrl: '', status: CopilotSetStatus.Public }

export const CreatePage: ComponentType = withGlobalErrorBoundary(
  withSuspensable(() => {
    const t = useTranslation().pages.create
    const params = useParams()
    const id = params.id ? +params.id : undefined

    const isNew = !id
    const submitAction = isNew ? t.publish : t.update

    const { data: apiOperation, save } = useEditableOperation(id)

    const defaultValues = useMemo(
      () => (apiOperation ? withEditorIds(toCopilotOperation(apiOperation)) : defaultOperation),
      [apiOperation],
    )
    const form = useForm<CopilotDocV1.Operation>({ defaultValues })
    const { handleSubmit, getValues, trigger, reset, setValue, setError, clearErrors } = form

    // 作业类型：创建时可选，编辑时锁定为已保存的类型。videoUrl 仅 VIDEO 类型使用。
    const [type, setType] = useState<CopilotType>(apiOperation?.type ?? CopilotType.PRTS)
    const [videoUrl, setVideoUrl] = useState<string>(apiOperation?.videoUrl ?? '')

    // 切换类型时如有会丢失的数据，先弹窗确认后再应用
    const applyTypeChange = (next: CopilotType) => {
      if (next === CopilotType.VIDEO) {
        // PRTS → VIDEO：清空动作序列
        setValue('actions', [])
      } else {
        // VIDEO → PRTS：清空视频链接
        setVideoUrl('')
      }
      setType(next)
    }
    const {
      pendingType,
      requestChange: handleTypeChange,
      cancel,
      confirm,
    } = useTypeSwitchConfirm({
      currentType: type,
      hasActions: () => (getValues('actions')?.length ?? 0) > 0,
      hasVideoUrl: () => !!videoUrl,
      apply: applyTypeChange,
    })

    const [operationStatus, setOperationStatus] = useState<CopilotSetStatus>(
      apiOperation?.status ?? CopilotSetStatus.Public,
    )
    const restoredDraft = useRef<Pick<Saved, 'v' | 'settings'>>()
    const settings = { type, videoUrl, status: operationStatus }
    const autosaveOptions: AutosaveOptions<CopilotDocV1.Operation> = {
      key: 'zoot-plus-editor',
      interval: 60_000,
      limit: 20,
      settings,
      shouldSave: (v, [latest]) => {
        // No new record for a blank form, an unmodified restore, or legacy rows with temporary IDs.
        if (isEqual(v, defaultOperation) && isEqual(settings, defaultSettings)) return false
        if (isEqual({ v, settings }, restoredDraft.current)) return false
        return (
          !latest || !isEqual(settings, latest.settings ?? defaultSettings) || !isEqual(v, withoutEditorIds(latest.v))
        )
      },
      onSave: () => {
        restoredDraft.current = undefined
      },
    }
    const { archive } = useAutosave(() => withoutEditorIds(getValues()), autosaveOptions)
    const { key } = useLocation()
    const [createdId, setCreatedId] = useState<number>()
    const uploading = form.formState.isSubmitting || (isNew && !!createdId)

    const typeLocked = !isNew || uploading

    const triggerValidation = async () => {
      clearErrors()

      if (!(await trigger())) {
        return false
      }

      const operation = toMaaOperation(getValues())

      return validateOperation(operation, setError)
    }

    const onSubmit = handleSubmit(async (raw: CopilotDocV1.Operation) => {
      try {
        if (type === CopilotType.VIDEO && !videoUrl.trim()) {
          setError('global' as any, {
            message: t.video_url_required,
          })
          return
        }

        const operation = toMaaOperation(raw)

        patchOperation(operation)

        if (!validateOperation(operation, setError)) {
          return
        }

        try {
          const savedId = await save(operation, settings)
          if (isNew && savedId) setCreatedId(savedId)
        } catch (e) {
          // handle a special error
          if (e instanceof Error && e.message.includes('is less than or equal to 0')) {
            const actionWithNegativeCostChanges =
              operation.actions?.findIndex((action) => (action?.cost_changes as number) < 0) ?? -1

            if (actionWithNegativeCostChanges !== -1) {
              throw new Error(
                t.negative_cost_not_supported({
                  actionIndex: actionWithNegativeCostChanges + 1,
                }),
              )
            }
          }

          throw e
        }

        AppToaster.show({
          intent: 'success',
          message: isNew ? t.task_publish_success : t.task_update_success,
        })
      } catch (e) {
        setError('global' as any, {
          message:
            e instanceof NetworkError
              ? isNew
                ? t.task_publish_failed({ error: e.message })
                : t.task_update_failed({ error: e.message })
              : formatError(e),
        })
      }
    })

    return (
      <>
        <OperationEditor
          form={form}
          type={type}
          typeLocked={typeLocked}
          videoUrl={videoUrl}
          onChangeType={handleTypeChange}
          onChangeVideoUrl={setVideoUrl}
          toolbar={
            <>
              <AutosaveSheet
                minimal
                className={s.autosave}
                archive={archive}
                options={autosaveOptions}
                itemTitle={(record) => record.v.doc?.title || t.untitled}
                lockedType={typeLocked ? type : undefined}
                onRestore={({ v, settings: saved }) => {
                  if (typeLocked && saved && saved.type !== type) return
                  const restored = { ...(saved ?? settings) }
                  // Restoring a draft must never make an existing private operation public.
                  if (operationStatus === CopilotSetStatus.Private) restored.status = operationStatus
                  restoredDraft.current = { v: withoutEditorIds(v), settings: restored }
                  setOperationStatus(restored.status)
                  setType(restored.type)
                  setVideoUrl(restored.videoUrl)
                  reset(withEditorIds(v), { keepDefaultValues: true })
                }}
              />
              <SourceEditorButton className={s.toolbarAction} form={form} triggerValidation={triggerValidation} />
              <Button
                intent="primary"
                className={s.toolbarAction}
                icon={Upload}
                text={submitAction}
                loading={uploading}
                onClick={() => {
                  // manually clear the `global` error or else the submission will be blocked
                  clearErrors()
                  void onSubmit()
                }}
              />
              <div className={s.toolbarBreak} />
              <div className={s.visibility}>
                <Tooltip
                  placement="bottom"
                  content={
                    <>
                      {t.public_task_description}
                      <br />
                      {t.private_task_description}
                    </>
                  }
                >
                  <Checkbox
                    className={s.publicCheckbox}
                    checked={operationStatus === CopilotSetStatus.Public}
                    onChange={(e) =>
                      setOperationStatus(e.currentTarget.checked ? CopilotSetStatus.Public : CopilotSetStatus.Private)
                    }
                  >
                    <span className={s.publicLabel}>{t.public}</span>
                  </Checkbox>
                </Tooltip>
              </div>
            </>
          }
        />
        {isNew && createdId && <Navigate replace to={'/create/' + createdId} state={{ draftKey: key }} />}
        <TypeSwitchConfirmAlert pendingType={pendingType} onCancel={cancel} onConfirm={confirm} />
      </>
    )
  }),
)
