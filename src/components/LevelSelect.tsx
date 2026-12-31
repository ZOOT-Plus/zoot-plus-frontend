import { ChevronDown, MapPinned } from 'lucide-react'
import { useTranslation } from '../i18n/i18n'
import { isCustomLevel } from '../models/level'
import { Button } from './ui/Button'
import { Select } from './Select'
import { useLevelPicker } from './useLevelPicker'
import s from './Operations.module.css'

export function LevelSelect({ value, onChange }: { value: string; onChange: (level: string) => void }) {
  const t = useTranslation().components.LevelSelect
  const { options, selected, clearQuery, onSearchKeyDown } = useLevelPicker(value, 'filter')
  return (
    <Select
      {...options}
      className={s.picker}
      onReset={() => {
        clearQuery()
        onChange('')
      }}
      onItemSelect={(level) => {
        if (!isCustomLevel(level)) clearQuery()
        onChange(level.stageId)
      }}
      inputProps={{ onKeyDown: onSearchKeyDown, placeholder: t.level_search_placeholder }}
      popoverProps={{ minimal: true }}
    >
      <Button minimal className={s.pickerButton} icon={MapPinned} rightIcon={ChevronDown}>
        {selected ? selected.catThree || selected.stageId : t.level}
      </Button>
    </Select>
  )
}
