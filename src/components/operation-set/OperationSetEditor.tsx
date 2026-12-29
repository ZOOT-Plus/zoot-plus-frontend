import { Button } from 'components/ui/Button'
import { Callout, NonIdealState } from 'components/ui/Display'
import { Checkbox, InputGroup, TextArea } from 'components/ui/Forms'
import { Dialog, DialogProps } from 'components/ui/Dialog'
import { Icon } from 'components/ui/Icon'
import { CircleAlert, Folder, Helicopter, Info, Save } from 'lucide-react'
import {
  createOperationSet,
  updateOperationSet,
  useRefreshOperationSet,
  useRefreshOperationSets,
} from 'apis/operation-set'
import clsx from 'clsx'
import { UpdateCopilotSetRequest } from 'zoot-plus-client'
import { lazy, useRef, useState } from 'react'
import { Controller, UseFormSetError, useForm } from 'react-hook-form'

import { FormField } from 'components/FormField'
import { AppToaster } from 'components/Toaster'
import { Suspensable } from 'components/Suspensable'
import { OperationSet } from 'models/operation-set'
import { formatError } from 'utils/error'

import { useTranslation } from '../../i18n/i18n'
import type { OperationSelectorRef } from './OperationSelector'
import s from './OperationSet.module.css'

// Only editing a non-empty set needs drag-and-drop, not creating a set or browsing the home page.
const OperationSelector = lazy(() => import('./OperationSelector'))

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
      <Suspensable>
        <OperationSetForm key={operationSet?.id} operationSet={operationSet} onSubmit={onSubmit} />
      </Suspensable>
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
