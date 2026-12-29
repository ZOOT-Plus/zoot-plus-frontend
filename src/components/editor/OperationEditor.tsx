import { AnchorButton, Button, ButtonGroup } from 'components/ui/Button'
import { Callout, H4 } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { InputGroup, TextArea } from 'components/ui/Forms'
import { MenuItem } from 'components/ui/Menu'
import { Tooltip } from 'components/ui/Popover'
import { CircleAlert, ExternalLink, FileText, Highlighter } from 'lucide-react'
import { useLevels } from 'apis/level'
import clsx from 'clsx'
import Fuse from 'fuse.js/basic'
import { FC, ReactNode, useEffect, useMemo, useState } from 'react'
import { Control, FieldErrors, UseFormReturn, useController, useWatch } from 'react-hook-form'

import { FormField, FormField2 } from 'components/FormField'
import { HelperText } from 'components/HelperText'
import type { CopilotDocV1 } from 'models/copilot.schema'
import { CopilotType, Level, OpDifficulty, OpDifficultyBitFlag } from 'models/operation'

import { useTranslation } from '../../i18n/i18n'
import {
  createCustomLevel,
  findLevelByStageName,
  getPrtsMapUrl,
  getStageIdWithDifficulty,
  hasHardMode,
  isCustomLevel,
  isHardMode,
  toNormalMode,
} from '../../models/level'
import { useCurrentSize } from '../../utils/useCurrenSize'
import { formatError } from '../../utils/error'
import { Suggest } from '../Suggest'
import { CopilotTypePicker, VideoUrlField } from './CopilotTypePicker'
import { EditorActions } from './action/EditorActions'
import { FloatingMap } from './floatingMap/FloatingMap'
import { FloatingMapContext, useFloatingMap } from './floatingMap/FloatingMapContext'
import { EditorPerformer, EditorPerformerProps } from './operator/EditorPerformer'
import s from './OperationEditor.module.css'
import card from './EditorCard.module.css'

export const StageNameInput: FC<{
  control: Control<CopilotDocV1.Operation, object>
}> = ({ control }) => {
  const t = useTranslation()
  const {
    field: { value, onChange, onBlur },
    fieldState,
  } = useController({
    name: 'stageName',
    control,
    rules: { required: t.components.editor.OperationEditor.stage_required },
  })

  // we are going to manually handle loading state so we could show the skeleton state easily,
  // without swapping the actual element.
  const { data, error: levelError, isLoading } = useLevels()

  const levels = useMemo(
    () =>
      data
        // to simplify the list, we only show levels in normal mode
        .filter((level) => !isHardMode(level.stageId))
        .sort((a, b) => a.levelId.localeCompare(b.levelId)) || [],
    [data],
  )

  const fuse = useMemo(
    () =>
      new Fuse(levels, {
        keys: ['name', 'catOne', 'catTwo', 'catThree'],
        threshold: 0.3,
      }),
    [levels],
  )

  const selectedLevel = useMemo(
    () =>
      value
        ? findLevelByStageName(levels, value) || createCustomLevel(value)
        : // return null to ensure the component is controlled
          null,
    [levels, value],
  )

  const difficulty = useWatch({ control, name: 'difficulty' })
  const prtsMapUrl = selectedLevel
    ? getPrtsMapUrl(getStageIdWithDifficulty(selectedLevel.stageId, difficulty ?? OpDifficulty.UNKNOWN))
    : undefined

  // stageName should always be in normal mode
  const selectLevel = (level: Level) => onChange(toNormalMode(level.stageId))

  const { setLevel } = useFloatingMap()

  useEffect(() => {
    setLevel(selectedLevel || undefined)
  }, [selectedLevel, setLevel])

  return (
    <FormField2
      label={t.components.editor.OperationEditor.stage}
      field="stageName"
      error={levelError ? formatError(levelError) : fieldState.error}
      asterisk
      FormGroupProps={{
        helperText: (
          <>
            <p>{t.components.editor.OperationEditor.type_to_search}</p>
            <p>{t.components.editor.OperationEditor.for_main_event_stages}</p>
            <p>{t.components.editor.OperationEditor.for_paradox_stages}</p>
          </>
        ),
      }}
    >
      <div className={s.stageInput}>
        <Suggest<Level>
          items={levels}
          itemListPredicate={(query) => (query ? fuse.search(query).map((el) => el.item) : levels)}
          fieldState={fieldState}
          onReset={() => onChange('')}
          className={clsx(s.stageSearch, isLoading && 'skeleton')}
          disabled={isLoading}
          itemRenderer={(item, { handleClick, handleFocus, modifiers }) => (
            <MenuItem
              key={item.stageId}
              text={`${item.catThree} ${item.name}`}
              onClick={handleClick}
              onFocus={handleFocus}
              active={modifiers.active}
              disabled={modifiers.disabled}
            />
          )}
          selectedItem={selectedLevel}
          onItemSelect={selectLevel}
          inputValueRenderer={(item) =>
            isCustomLevel(item)
              ? `${item.name} (${t.components.editor.OperationEditor.custom})`
              : `${item.catThree} ${item.name}`
          }
          noResults={<MenuItem disabled text={t.components.editor.OperationEditor.no_matching_stages} />}
          createNewItemFromQuery={(query) => createCustomLevel(query)}
          createNewItemRenderer={(query, active, handleClick) => (
            <MenuItem
              key="create-new-item"
              text={t.components.editor.OperationEditor.use_custom_stage({
                query,
              })}
              icon={Highlighter}
              onClick={handleClick}
              active={active}
            />
          )}
          inputProps={{
            placeholder: t.components.editor.OperationEditor.stage,
            large: true,
            onBlur,
          }}
        />
        <Tooltip placement="top" content={t.components.editor.OperationEditor.view_in_prts_map}>
          <AnchorButton
            large
            icon={ExternalLink}
            aria-label={t.components.editor.OperationEditor.view_in_prts_map}
            target="_blank"
            href={prtsMapUrl}
            disabled={!prtsMapUrl}
          />
        </Tooltip>
      </div>
    </FormField2>
  )
}

const DifficultyPicker: FC<{
  control: Control<CopilotDocV1.Operation>
}> = ({ control }) => {
  const t = useTranslation()
  const {
    field: { value = OpDifficulty.UNKNOWN, onChange },
    fieldState: { error },
  } = useController({
    name: 'difficulty',
    control,
  })

  const stageName = useWatch({ control, name: 'stageName' })
  const { data: levels } = useLevels()
  const invalid = useMemo(() => {
    // if the stageName is a custom level, we always allow setting difficulty
    if (!findLevelByStageName(levels, stageName)) {
      return false
    }

    if (hasHardMode(levels, stageName)) {
      return false
    }

    return true
  }, [levels, stageName])

  useEffect(() => {
    if (invalid && value !== OpDifficulty.UNKNOWN) {
      onChange(OpDifficulty.UNKNOWN)
    }
  }, [invalid, value, onChange])

  const toggle = (bit: OpDifficultyBitFlag) => {
    onChange(value ^ bit)
  }

  return (
    <FormField2
      label={t.components.editor.OperationEditor.stage_difficulty}
      description={t.components.editor.OperationEditor.difficulty_description}
      FormGroupProps={{
        helperText: invalid ? t.components.editor.OperationEditor.no_challenge_mode : '',
      }}
      field="difficulty"
      error={error}
    >
      <ButtonGroup>
        <Button
          disabled={invalid}
          active={!!(value & OpDifficultyBitFlag.REGULAR)}
          onClick={() => toggle(OpDifficultyBitFlag.REGULAR)}
        >
          {t.components.editor.OperationEditor.normal}
        </Button>
        <Button
          disabled={invalid}
          active={!!(value & OpDifficultyBitFlag.HARD)}
          onClick={() => toggle(OpDifficultyBitFlag.HARD)}
        >
          {t.components.editor.OperationEditor.challenge}
        </Button>
      </ButtonGroup>
    </FormField2>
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
              <FormField
                label={t.components.editor.OperationEditor.job_title}
                field="doc.title"
                control={control}
                error={errors.doc?.title}
                ControllerProps={{
                  rules: {
                    required: t.components.editor.OperationEditor.title_required,
                  },
                  render: ({ field }) => (
                    <InputGroup
                      large
                      id="doc.title"
                      placeholder={t.components.editor.OperationEditor.title_placeholder}
                      {...field}
                      value={field.value || ''}
                    />
                  ),
                }}
              />
            </div>
          </div>

          <div className={s.metadata}>
            <div className={s.stage}>
              <DifficultyPicker control={control} />
            </div>
            <div className={s.description}>
              <FormField
                label={t.components.editor.OperationEditor.job_description}
                field="doc.details"
                control={control}
                error={errors.doc?.details}
                ControllerProps={{
                  render: ({ field }) => (
                    <TextArea
                      fill
                      rows={4}
                      autoResize
                      large
                      id="doc.details"
                      placeholder={t.components.editor.OperationEditor.description_placeholder}
                      {...field}
                      value={field.value || ''}
                    />
                  ),
                }}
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

        {!isLG && <FloatingMap />}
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
