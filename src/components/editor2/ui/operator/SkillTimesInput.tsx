import { NumericInput2 } from '../../../editor-shared/NumericInput2'
import s from './SkillTimesInput.module.css'

interface SkillTimesInputProps {
  value?: number
  onChange: (value: number | undefined) => void
}

// 用占位符显示 MAA 的默认次数，避免清空后继续输入时拼到 1 后面。
export const SkillTimesInput = ({ value, onChange }: SkillTimesInputProps) => (
  <NumericInput2
    intOnly
    min={1}
    className={s.times}
    inputClassName={s.count}
    value={value ?? ''}
    placeholder="1"
    wheelStepSize={1}
    onValueChange={(v) => onChange(Number.isNaN(v) ? undefined : v)}
  />
)
