import { useController } from 'react-hook-form'

import { EditorFieldProps } from 'components/editor/EditorFieldProps'
import type { CopilotDocV1 } from 'models/copilot.schema'

import { useTranslation } from '../../../i18n/i18n'
import { coordinateLabels, updateCoordinate } from '../../../models/coordinates'
import { FieldResetButton } from '../../FieldResetButton'
import { FormField } from '../../FormField'
import { NumericInput2 } from 'components/editor-shared/NumericInput2'
import s from './EditorActions.module.css'

interface EditorActionDistanceProps extends EditorFieldProps<CopilotDocV1.Action, [number, number]> {}

export const EditorActionDistance = ({ name, control, rules, ...controllerProps }: EditorActionDistanceProps) => {
  const t = useTranslation()

  const {
    field: { onChange, onBlur, value },
    formState: { errors },
  } = useController({
    name,
    control,
    rules: {
      required: t.components.editor.action.EditorActionDistance.distance_required,
      validate: (v) => {
        // v being undefined is allowed because the `required` rule will handle it properly
        if (v) {
          if (!(Array.isArray(v) && v.length === 2 && v.every((i) => Number.isFinite(i)))) {
            return t.components.editor.action.EditorActionDistance.not_valid_number
          }
        }
        return undefined
      },
      ...rules,
    },
    ...controllerProps,
  })

  const update = (index: number, next: number) => onChange(updateCoordinate(value, index, next, 2))

  return (
    <FormField
      asterisk
      label={t.components.editor.action.EditorActionDistance.movement_distance}
      field={name}
      error={errors[name]}
      className={s.parameter}
    >
      <div className={s.coordinates}>
        {coordinateLabels(t, 'distance').map((placeholder, index) => (
          <NumericInput2
            key={index}
            selectAllOnFocus
            className={index === 0 ? s.firstCoordinate : undefined}
            placeholder={placeholder}
            aria-label={placeholder}
            stepSize={0.5}
            onValueChange={(v) => update(index, v)}
            onBlur={onBlur}
            value={value?.[index] ?? ''}
            rightElement={
              <FieldResetButton disabled={value?.[index] === undefined} onReset={() => update(index, NaN)} />
            }
          />
        ))}
      </div>
    </FormField>
  )
}
