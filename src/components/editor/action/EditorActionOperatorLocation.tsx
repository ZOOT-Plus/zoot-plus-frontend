import { NumericInput2 } from 'components/editor-shared/NumericInput2'
import { useEffect } from 'react'
import { useController } from 'react-hook-form'

import { EditorFieldProps } from 'components/editor/EditorFieldProps'
import type { CopilotDocV1 } from 'models/copilot.schema'

import { useTranslation } from '../../../i18n/i18n'
import { Level } from '../../../models/operation'
import { useMessage } from '../../../utils/messenger'
import { useCurrentSize } from '../../../utils/useCurrenSize'
import { coordinateLabels, updateCoordinate } from '../../../models/coordinates'
import { FieldResetButton } from '../../FieldResetButton'
import { FormField } from '../../FormField'
import { useFloatingMap } from 'components/editor-shared/floatingMap/FloatingMapContext'
import { MAP_ORIGIN, TileClickMessage } from 'components/editor-shared/floatingMap/connection'
import s from './EditorActions.module.css'

interface EditorActionOperatorLocationProps extends EditorFieldProps<CopilotDocV1.Action, [number, number]> {
  actionType: CopilotDocV1.Type
  level?: Level
}

export const EditorActionOperatorLocation = ({
  name,
  control,
  actionType,
  level,
  rules,
  ...controllerProps
}: EditorActionOperatorLocationProps) => {
  const t = useTranslation()
  const { isLG } = useCurrentSize()
  const labels = t.components.editor.action.EditorActionOperatorLocation
  const isRequired = actionType === 'Deploy' || actionType === 'SetUnitLocation'

  const {
    field: { onChange, onBlur, value },
    formState: { errors },
  } = useController({
    name,
    control,
    rules: {
      required: isRequired && labels.location_required,
      validate: (v) => {
        // v being undefined is allowed because the `required` rule will handle it properly
        if (v) {
          if (!(Array.isArray(v) && v.length === 2 && v.every((i) => i >= 0 && Number.isFinite(i)))) {
            return labels.invalid_location
          }

          if (level) {
            if (v[0] >= level.width) {
              return labels.x_out_of_range({ max: level.width - 1 })
            }
            if (v[1] >= level.height) {
              return labels.y_out_of_range({ max: level.height - 1 })
            }
          }
        }
        return undefined
      },
      ...rules,
    },
    ...controllerProps,
  })

  const { setActiveTiles } = useFloatingMap()

  useEffect(() => {
    if (value?.[0] !== undefined && value?.[1] !== undefined) {
      setActiveTiles([{ x: value[0], y: value[1] }])
    } else {
      setActiveTiles([])
    }
  }, [value, setActiveTiles])

  // reset active tiles when unmounting
  useEffect(() => () => setActiveTiles([]), [setActiveTiles])

  useMessage<TileClickMessage>(MAP_ORIGIN, 'tileClick', (message) => {
    const [x, y] = message.data.maaLocation
    onChange([x, y])
  })

  const update = (index: number, next: number) => onChange(updateCoordinate(value, index, next, 2))

  return (
    <FormField
      label={labels.operator_location}
      field="location"
      asterisk={isRequired}
      error={errors[name]}
      description={labels.map_location_description}
      className={s.parameter}
      helperText={isLG ? labels.enter_coordinates : labels.click_on_map}
    >
      <div className={s.coordinates}>
        {coordinateLabels(t, 'location').map((placeholder, index) => (
          <NumericInput2
            key={index}
            selectAllOnFocus
            className={index === 0 ? s.firstCoordinate : undefined}
            placeholder={placeholder}
            aria-label={placeholder}
            intOnly
            min={0}
            minorStepSize={null}
            buttonPosition="none"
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
