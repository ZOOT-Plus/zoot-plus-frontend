import { Button } from 'components/ui/Button'
import { Callout, NonIdealState } from 'components/ui/Display'
import { Checkbox } from 'components/ui/Forms'
import { Icon } from 'components/ui/Icon'
import { CircleAlert, Helicopter, Info, Save } from 'lucide-react'
import { createOperationSet, updateOperationSet, useRefreshOperationSets } from 'apis/operation-set'
import clsx from 'clsx'
import { lazy, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { TextField } from 'components/FormField'
import { AppToaster } from 'components/Toaster'
import { OperationSet } from 'models/operation-set'
import { formatError } from 'utils/error'

import { useTranslation } from '../../i18n/i18n'
import s from './OperationSet.module.css'

// Only editing a non-empty set needs drag-and-drop, not creating a set or browsing the home page.
const OperationSelector = lazy(() => import('./OperationSelector'))

interface FormProps {
  operationSet?: OperationSet
  onClose: () => void
}

interface FormValues {
  name: string
  description: string
  status: 'PUBLIC' | 'PRIVATE'
}

export default function OperationSetForm({ operationSet, onClose }: FormProps) {
  const t = useTranslation().components.operationSet.OperationSetEditor
  const refresh: (ids: number[]) => void = useRefreshOperationSets()
  const isEdit = !!operationSet

  // Detail pages may be incomplete. Reconcile only the user's edits with the latest membership.
  const members = operationSet?.copilotIds
  const [order, setOrder] = useState<number[]>()
  const [removed, setRemoved] = useState<Record<number, boolean>>({})
  const orderedIds = useMemo(() => {
    if (!members || !order) return members ?? []
    const remaining = new Set(members)
    const retained = order.filter((id) => remaining.delete(id))
    return [...retained, ...remaining]
  }, [members, order])
  const [globalError, setGlobalError] = useState<string>()

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    defaultValues: operationSet || {
      name: '',
      description: '',
      status: 'PRIVATE',
    },
  })

  const onSubmit = handleSubmit(async ({ name, description, status }) => {
    try {
      if (name.includes('自用') && status !== 'PRIVATE') {
        setGlobalError(t.personal_use_warning)
        return
      }

      if (operationSet) {
        const copilotIds = orderedIds.filter((id) => !removed[id])
        await updateOperationSet({ id: operationSet.id, name, description, status, copilotIds })
      } else {
        await createOperationSet({ name, description, status, operationIds: [] })
      }
      AppToaster.show({ intent: 'success', message: operationSet ? t.update_success : t.create_success })
      refresh(operationSet ? [operationSet.id] : [])
      onClose()
    } catch (e) {
      console.warn(e)
      setGlobalError(formatError(e))
    }
  })

  return (
    <form className={clsx(s.form, isEdit && s.editing)} onSubmit={onSubmit}>
      <div className={s.panes}>
        {isEdit && (
          <div className={s.operations}>
            {operationSet.copilotIds.length > 0 ? (
              <OperationSelector
                members={operationSet.copilotIds}
                orderedIds={orderedIds}
                onReorder={setOrder}
                removed={removed}
                onToggle={(id) => setRemoved((prev) => ({ ...prev, [id]: !prev[id] }))}
              />
            ) : (
              <NonIdealState
                icon={Helicopter}
                description={
                  <>
                    {t.no_jobs_yet}
                    <br />
                    {t.add_from_list}
                  </>
                }
              />
            )}
          </div>
        )}

        <div className={s.fields}>
          <TextField
            label={t.title}
            name="name"
            control={control}
            rules={{
              required: t.title_required,
            }}
          />

          <TextField label={t.description} name="description" control={control} rows={6} />

          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <Checkbox
                {...field}
                value={undefined}
                checked={field.value === 'PRIVATE'}
                onChange={(e) => field.onChange((e.target as HTMLInputElement).checked ? 'PRIVATE' : 'PUBLIC')}
                label={t.for_personal_use}
              />
            )}
          />
        </div>
      </div>

      <div className={s.formFooter}>
        {isEdit && (
          <div className={s.saveHint}>
            <Icon icon={Info} /> {t.click_save}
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
          {isEdit ? t.save : t.create}
        </Button>
      </div>

      {globalError && (
        <Callout intent="danger" icon={CircleAlert} title={t.error}>
          {globalError}
        </Callout>
      )}
    </form>
  )
}
