import { Button } from 'components/ui/Button'
import { ChevronsUpDown } from 'lucide-react'
import { FC, Ref, useEffect, useMemo } from 'react'

import { useLevels } from '../../../../apis/level'
import { i18nDefer, useTranslation } from '../../../../i18n/i18n'
import { findLevelByStageName, hasHardMode } from '../../../../models/level'
import { OpDifficulty } from '../../../../models/operation'
import { DetailedSelect, DetailedSelectChoice } from '../../../editor-shared/DetailedSelect'
import s from './InfoEditor.module.css'

interface DifficultyPickerProps {
  stageName?: string
  selectRef?: Ref<HTMLInputElement>
  value?: OpDifficulty
  onChange: (value: OpDifficulty, programmatically: boolean) => void
}

const DIFFICULTIES = [
  {
    type: 'choice',
    title: i18nDefer.components.editor2.DifficultyPicker.default,
    value: OpDifficulty.UNKNOWN,
  },
  {
    type: 'choice',
    title: i18nDefer.components.editor2.DifficultyPicker.regular,
    value: OpDifficulty.REGULAR,
  },
  {
    type: 'choice',
    title: i18nDefer.components.editor2.DifficultyPicker.hard,
    value: OpDifficulty.HARD,
  },
  {
    type: 'choice',
    title: i18nDefer.components.editor2.DifficultyPicker.regular_and_hard,
    value: OpDifficulty.REGULAR_HARD,
  },
] satisfies DetailedSelectChoice[]

export const DifficultyPicker: FC<DifficultyPickerProps> = ({ stageName, value, onChange }) => {
  const t = useTranslation()
  const { data: levels } = useLevels()

  const isValidLevel = useMemo(() => {
    if (!stageName) {
      return false
    }
    // if the stageName is a custom level, we always allow setting difficulty
    if (!findLevelByStageName(levels, stageName)) {
      return true
    }
    return hasHardMode(levels, stageName)
  }, [levels, stageName])

  useEffect(() => {
    if (!isValidLevel && value !== undefined && value !== OpDifficulty.UNKNOWN) {
      onChange(OpDifficulty.UNKNOWN, true)
    }
  }, [isValidLevel, value, onChange])

  return (
    <div className={s.difficulty}>
      <DetailedSelect
        disabled={!isValidLevel}
        items={DIFFICULTIES}
        value={value}
        onItemSelect={(item) => onChange(item.value as OpDifficulty, false)}
      >
        {
          <Button className={s.difficultyButton} rightIcon={ChevronsUpDown} disabled={!isValidLevel}>
            {(DIFFICULTIES.find((item) => item.value === value) ?? DIFFICULTIES[0]).title()}
          </Button>
        }
      </DetailedSelect>
      <span className={s.loadError}>
        {!stageName
          ? t.components.editor2.DifficultyPicker.select_level
          : !isValidLevel
            ? t.components.editor2.DifficultyPicker.no_hard_mode
            : null}
      </span>
    </div>
  )
}
