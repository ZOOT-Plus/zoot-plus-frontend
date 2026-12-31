import { useController } from 'react-hook-form'

import { EditorFieldProps } from 'components/editor/EditorFieldProps'
import type { CopilotDocV1 } from 'models/copilot.schema'

import { useTranslation } from '../../../i18n/i18n'
import { coordinateLabels, updateCoordinate } from '../../../models/coordinates'
import { FormField } from '../../FormField'
import { NumericInput2 } from 'components/editor-shared/NumericInput2'
import s from './EditorActions.module.css'

interface EditorActionRectProps extends EditorFieldProps<CopilotDocV1.Action, [number, number, number, number]> {
  label: string
  required?: boolean
  requiredMessage?: string
}

// 720p 基准像素矩形 [x, y, w, h] 的通用输入，用于 Click 的 rect 与 Swipe 的 begin/end
export const EditorActionRect = ({
  name,
  control,
  label,
  required,
  requiredMessage,
  rules,
  ...controllerProps
}: EditorActionRectProps) => {
  const t = useTranslation()

  const {
    field: { onChange, onBlur, value },
    formState: { errors },
  } = useController({
    name,
    control,
    rules: {
      required: required && (requiredMessage ?? t.components.editor.action.EditorActionRect.rect_required),
      validate: (v) => {
        // v being undefined is allowed because the `required` rule will handle it properly
        if (v) {
          if (!(Array.isArray(v) && v.length === 4 && v.every((i) => Number.isFinite(i)))) {
            return t.components.editor.action.EditorActionRect.not_valid_rect
          }
        }
        return undefined
      },
      ...rules,
    },
    ...controllerProps,
  })

  return (
    <FormField label={label} asterisk={required} field={name} error={errors[name]} className={s.parameter}>
      <div className={s.rectangle}>
        {coordinateLabels(t, 'rect').map((placeholder, index) => (
          <NumericInput2
            key={index}
            selectAllOnFocus
            intOnly
            min={0}
            buttonPosition="none"
            inputClassName={s.pixelInput}
            placeholder={placeholder}
            aria-label={label + ' ' + placeholder}
            stepSize={1}
            onValueChange={(v) => onChange(updateCoordinate(value, index, v, 4))}
            onBlur={onBlur}
            value={value?.[index]?.toString() ?? ''}
          />
        ))}
      </div>
    </FormField>
  )
}
