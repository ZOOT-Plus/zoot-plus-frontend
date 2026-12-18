import { NumericInput2 } from '../../../editor/NumericInput2'

interface SkillTimesInputProps {
  value?: number
  onChange: (value: number | undefined) => void
}

// 用占位符显示 MAA 的默认次数，避免清空后继续输入时拼到 1 后面。
export const SkillTimesInput = ({ value, onChange }: SkillTimesInputProps) => (
  <NumericInput2
    intOnly
    min={1}
    className="inline-flex"
    inputClassName="!p-0 !w-8 text-center font-semibold"
    value={value ?? ''}
    placeholder="1"
    wheelStepSize={1}
    onValueChange={(v) => onChange(Number.isNaN(v) ? undefined : v)}
  />
)
