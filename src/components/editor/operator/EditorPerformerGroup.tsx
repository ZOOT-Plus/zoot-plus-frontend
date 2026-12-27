import { Button } from 'components/ui/Button'
import { Callout } from 'components/ui/Display'
import { InputGroup } from 'components/ui/Forms'
import { Info, Pencil, Plus, X } from 'lucide-react'
import { useEffect } from 'react'
import { SubmitHandler, UseFormSetError, useForm } from 'react-hook-form'

import { CardTitle } from 'components/CardTitle'
import { FormField } from 'components/FormField'
import { EditorResetButton } from 'components/editor/EditorResetButton'
import { FormError } from 'components/editor/FormError'
import { FormSubmitButton } from 'components/editor/FormSubmitButton'
import type { CopilotDocV1 } from 'models/copilot.schema'

import { useTranslation } from '../../../i18n/i18n'
import { FactItem } from '../../FactItem'
import s from './EditorPerformer.module.css'
import card from '../EditorCard.module.css'

export interface EditorPerformerGroupProps {
  group?: CopilotDocV1.Group
  submit: (group: CopilotDocV1.Group, setError?: UseFormSetError<CopilotDocV1.Group>, fromSheet?: boolean) => boolean
  onCancel: () => void
  categorySelector: JSX.Element
}

export const EditorPerformerGroup = ({ group, submit, onCancel, categorySelector }: EditorPerformerGroupProps) => {
  const t = useTranslation()
  const isNew = !group

  const {
    control,
    reset,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CopilotDocV1.Group>({
    defaultValues: {
      name: '',
    },
  })

  useEffect(() => {
    reset(group, { keepDefaultValues: true })
  }, [reset, group])

  const onSubmit: SubmitHandler<CopilotDocV1.Group> = (values) => {
    values.name = values.name.trim()

    if (submit(values, setError)) {
      reset()
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div className={card.formHeader}>
        <CardTitle className={card.formTitle} icon={Plus}>
          {categorySelector}
        </CardTitle>

        <div className={card.spacer} />

        <EditorResetButton
          reset={reset}
          entityName={t.components.editor.operator.EditorPerformerGroup.editing_operator_group}
        />
      </div>

      <Callout className={s.groupHint}>
        <FactItem
          dense
          icon={Info}
          title={t.components.editor.operator.EditorPerformerGroup.what_is_group}
          className={s.sectionTitle}
        />
        <div>{t.components.editor.operator.EditorPerformerGroup.group_explanation}</div>
      </Callout>

      <FormField
        label={t.components.editor.operator.EditorPerformerGroup.group_name}
        field="name"
        control={control}
        error={errors.name}
        description={t.components.editor.operator.EditorPerformerGroup.name_description}
        ControllerProps={{
          rules: {
            validate: (value) => !!value.trim() || t.components.editor.operator.EditorPerformerGroup.name_required,
          },
          render: ({ field }) => (
            <InputGroup
              large
              placeholder={t.components.editor.operator.EditorPerformerGroup.name_placeholder}
              {...field}
            />
          ),
        }}
      />

      <div className={s.submit}>
        <FormSubmitButton control={control} icon={isNew ? Plus : Pencil}>
          {isNew
            ? t.components.editor.operator.EditorPerformerGroup.add
            : t.components.editor.operator.EditorPerformerGroup.save}
        </FormSubmitButton>

        {!isNew && (
          <Button icon={X} className={card.cancel} onClick={onCancel}>
            {t.components.editor.operator.EditorPerformerGroup.cancel_edit}
          </Button>
        )}
      </div>

      <FormError errors={errors} />
    </form>
  )
}
