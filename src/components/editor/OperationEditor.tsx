import { Button } from 'components/ui/Button'
import { Callout, H4 } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { CircleAlert, FileText } from 'lucide-react'
import { useLevels } from 'apis/level'
import { FC, ReactNode, useEffect, useState } from 'react'
import { Control, FieldErrors, UseFormReturn, useController, useWatch } from 'react-hook-form'

import { TextField } from 'components/FormField'
import { HelperText } from 'components/HelperText'
import type { CopilotDocV1 } from 'models/copilot.schema'
import { CopilotType } from 'models/operation'

import { useTranslation } from '../../i18n/i18n'
import { findLevelByStageName } from '../../models/level'
import { useCurrentSize } from '../../utils/useCurrenSize'
import { StageField, DifficultyField } from './StageFields'
import { CopilotTypePicker, VideoUrlField } from './CopilotTypePicker'
import { EditorActions } from './action/EditorActions'
import { FloatingMap } from 'components/editor-shared/floatingMap/FloatingMap'
import { FloatingMapContext } from 'components/editor-shared/floatingMap/FloatingMapContext'
import { EditorPerformer, EditorPerformerProps } from './operator/EditorPerformer'
import s from './OperationEditor.module.css'
import card from './EditorCard.module.css'

function StageNameInput({ control }: { control: Control<CopilotDocV1.Operation> }) {
  const t = useTranslation()
  const { field, fieldState } = useController({
    name: 'stageName',
    control,
    rules: { required: t.components.editor.OperationEditor.stage_required },
  })
  const difficulty = useWatch({ control, name: 'difficulty' })
  return (
    <StageField
      value={field.value}
      difficulty={difficulty}
      fieldState={fieldState}
      onBlur={field.onBlur}
      onChange={field.onChange}
    />
  )
}

function DifficultyPicker({ control }: { control: Control<CopilotDocV1.Operation> }) {
  const { field, fieldState } = useController({ name: 'difficulty', control })
  const stageName = useWatch({ control, name: 'stageName' })
  return (
    <DifficultyField stageName={stageName} value={field.value} error={fieldState.error} onChange={field.onChange} />
  )
}

export interface OperationEditorProps {
  form: UseFormReturn<CopilotDocV1.Operation>
  toolbar: ReactNode
  /** 作业类型（创建后不可更改） */
  type: CopilotType
  /** 编辑已有作业时为 true，锁定类型切换 */
  typeLocked?: boolean
  videoUrl: string
  onChangeType: (type: CopilotType) => void
  onChangeVideoUrl: (value: string) => void
}

export const OperationEditor: FC<OperationEditorProps> = ({
  form: {
    control,
    watch,
    getValues,
    setValue,
    formState: { errors },
  },
  toolbar,
  type,
  typeLocked,
  videoUrl,
  onChangeType,
  onChangeVideoUrl,
}) => {
  const t = useTranslation()
  const { data: levels } = useLevels()

  const stageName = watch('stageName')

  const { isLG } = useCurrentSize()

  // set default title if not set
  useEffect(() => {
    if (!getValues('doc.title')) {
      const level = findLevelByStageName(levels, stageName)

      if (level) {
        setValue('doc.title', [level.catTwo, level.catThree, level.name].filter(Boolean).join(' - '))
      }
    }
  }, [stageName, levels, getValues, setValue])

  const globalError = (errors as FieldErrors<{ global: void }>).global?.message

  return (
    <FloatingMapContext>
      <section className={s.editor}>
        <div className={s.toolbar}>
          <Icon icon={FileText} />
          <span className={s.title}>{t.components.editor.OperationEditor.job_editor}</span>
          <div className={s.spacer} />

          {toolbar}
        </div>

        {globalError && (
          <Callout
            className={s.error}
            intent="danger"
            icon={CircleAlert}
            title={t.components.editor.OperationEditor.error}
          >
            {globalError.split('\n').map((line) => (
              <p key={line}>{line}</p>
            ))}
          </Callout>
        )}

        <div className={s.content}>
          <H4>{t.components.editor.OperationEditor.job_metadata}</H4>
          <CopilotTypePicker type={type} locked={typeLocked} onChange={onChangeType} />
          {type === CopilotType.VIDEO && (
            <div className={s.video}>
              <VideoUrlField value={videoUrl} onChange={onChangeVideoUrl} />
            </div>
          )}
          <div className={s.metadata}>
            <div className={s.stage}>
              <StageNameInput control={control} />
            </div>
            <div className={s.description}>
              <TextField
                label={t.components.editor.OperationEditor.job_title}
                name="doc.title"
                control={control}
                placeholder={t.components.editor.OperationEditor.title_placeholder}
                large
                rules={{
                  required: t.components.editor.OperationEditor.title_required,
                }}
              />
            </div>
          </div>

          <div className={s.metadata}>
            <div className={s.stage}>
              <DifficultyPicker control={control} />
            </div>
            <div className={s.description}>
              <TextField
                label={t.components.editor.OperationEditor.job_description}
                name="doc.details"
                control={control}
                placeholder={t.components.editor.OperationEditor.description_placeholder}
                rows={4}
                autoResize
                large
              />
            </div>
          </div>

          <div className={card.separator} />

          <div className={s.sequence}>
            <div className={s.performers}>
              <EditorPerformerPanel control={control} getValues={getValues} />
            </div>
            {type === CopilotType.PRTS && (
              <div className={s.actions}>
                <H4>{t.components.editor.OperationEditor.action_sequence}</H4>
                <HelperText className={s.sectionIntro}>
                  <span>{t.components.editor.OperationEditor.drag_to_reorder}</span>
                </HelperText>
                <EditorActions control={control} />
              </div>
            )}
          </div>
        </div>

        {!isLG && <FloatingMap stageName={stageName} />}
      </section>
    </FloatingMapContext>
  )
}

const EditorPerformerPanel: FC<EditorPerformerProps> = (props) => {
  const t = useTranslation()
  const [reload, setReload] = useState(false)

  // temporary workaround for https://github.com/clauderic/dnd-kit/issues/799
  if (reload) {
    setTimeout(() => setReload(false), 100)
    return null
  }

  return (
    <>
      <H4>{t.components.editor.OperationEditor.operators_and_groups}</H4>
      <HelperText className={s.sectionIntro}>
        <span>{t.components.editor.OperationEditor.drag_to_reorder_operators}</span>
        <span>
          {t.components.editor.OperationEditor.drag_too_fast_issue}
          <Button minimal className={s.refresh} onClick={() => setReload(true)}>
            {t.components.editor.OperationEditor.refresh_ui}
          </Button>
          {t.components.editor.OperationEditor.to_fix_no_data_loss}
        </span>
      </HelperText>
      <EditorPerformer {...props} />
    </>
  )
}
