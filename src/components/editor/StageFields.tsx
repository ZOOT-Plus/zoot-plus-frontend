import clsx from 'clsx'
import { ExternalLink } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import type { ControllerFieldState, FieldError } from 'react-hook-form'

import { useLevels } from 'apis/level'
import { FieldResetButton } from 'components/FieldResetButton'
import { FormField } from 'components/FormField'
import { AnchorButton, Button, ButtonGroup } from 'components/ui/Button'
import { Tooltip } from 'components/ui/Popover'
import { Suggest } from 'components/ui/Select'
import { levelLabel, useLevelPicker } from 'components/useLevelPicker'
import { formatError } from '../../utils/error'
import { useTranslation } from '../../i18n/i18n'
import {
  findLevelByStageName,
  getPrtsMapUrl,
  getStageIdWithDifficulty,
  hasHardMode,
  isCustomLevel,
  toNormalMode,
} from '../../models/level'
import { Level, OpDifficulty, OpDifficultyBitFlag } from '../../models/operation'
import s from './OperationEditor.module.css'

interface StageFieldProps {
  value: string
  difficulty?: OpDifficulty
  onChange: (value: string, level?: Level) => void
  fieldState?: ControllerFieldState
  onBlur?: () => void
  compact?: boolean
}

export function StageField({
  value,
  difficulty = OpDifficulty.UNKNOWN,
  onChange,
  fieldState,
  onBlur,
  compact = false,
}: StageFieldProps) {
  const {
    editor: { OperationEditor: t, EditorResetButton },
    editor2: { LevelSelect },
  } = useTranslation().components
  const { options, selected, error, isLoading, clearQuery, onSearchKeyDown } = useLevelPicker(
    value,
    compact ? 'editor' : 'classic',
  )
  const url = selected && getPrtsMapUrl(getStageIdWithDifficulty(selected.stageId, difficulty))

  const mapTitle = compact ? LevelSelect.view_external : t.view_in_prts_map
  const picker = (
    <div className={compact ? s.compactStage : s.stageInput}>
      <Suggest
        {...options}
        className={clsx(!compact && s.stageSearch, isLoading && 'skeleton')}
        disabled={isLoading}
        onItemSelect={(level) => onChange(compact ? level.stageId : toNormalMode(level.stageId), level)}
        inputValueRenderer={(level) => (isCustomLevel(level) ? `${level.name} (${t.custom})` : levelLabel(level))}
        inputProps={{
          id: 'stageName',
          placeholder: compact ? LevelSelect.placeholder : t.stage,
          large: true,
          onBlur,
          onKeyDown: onSearchKeyDown,
          rightElement: (
            <FieldResetButton
              aria-label={EditorResetButton.reset_entity({ entityName: t.stage })}
              disabled={fieldState ? !fieldState.isDirty : !selected && !options.query}
              onReset={() => {
                clearQuery()
                onChange('')
              }}
            />
          ),
        }}
        resetOnClose
        popoverProps={{ minimal: compact }}
      />
      <Tooltip placement="top" content={mapTitle}>
        <AnchorButton
          large
          icon={ExternalLink}
          aria-label={mapTitle}
          minimal={compact}
          target="_blank"
          rel="noopener noreferrer"
          href={url}
          disabled={!url}
        />
      </Tooltip>
      {compact && error && <small>{LevelSelect.load_error({ error: formatError(error) })}</small>}
    </div>
  )
  if (compact) return picker

  return (
    <FormField
      label={t.stage}
      field="stageName"
      error={error || fieldState?.error}
      asterisk
      helperText={
        <>
          <p>{t.type_to_search}</p>
          <p>{t.for_main_event_stages}</p>
          <p>{t.for_paradox_stages}</p>
        </>
      }
    >
      {picker}
    </FormField>
  )
}

interface DifficultyFieldProps {
  stageName: string
  value?: OpDifficulty
  onChange: (value: OpDifficulty, programmatically?: boolean) => void
  error?: FieldError
}

export function DifficultyField({ stageName, value = OpDifficulty.UNKNOWN, onChange, error }: DifficultyFieldProps) {
  const t = useTranslation().components.editor.OperationEditor
  const { data: levels } = useLevels()
  // Custom stages have no known restrictions.
  const invalid = useMemo(
    () => !!findLevelByStageName(levels, stageName) && !hasHardMode(levels, stageName),
    [levels, stageName],
  )
  useEffect(() => {
    if (invalid && value !== OpDifficulty.UNKNOWN) onChange(OpDifficulty.UNKNOWN, true)
  }, [invalid, value, onChange])

  return (
    <FormField
      label={t.stage_difficulty}
      description={t.difficulty_description}
      field="difficulty"
      error={error}
      helperText={invalid ? t.no_challenge_mode : undefined}
    >
      <ButtonGroup>
        {(
          [
            [OpDifficultyBitFlag.REGULAR, t.normal],
            [OpDifficultyBitFlag.HARD, t.challenge],
          ] as const
        ).map(([bit, text]) => (
          <Button
            key={bit}
            disabled={invalid}
            active={!!(value & bit)}
            aria-pressed={!!(value & bit)}
            onClick={() => onChange(value ^ bit)}
          >
            {text}
          </Button>
        ))}
      </ButtonGroup>
    </FormField>
  )
}
