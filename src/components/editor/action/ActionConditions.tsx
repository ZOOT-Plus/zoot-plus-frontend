import { useId } from 'react'
import { type Control, useFormState } from 'react-hook-form'

import { useTranslation } from '../../../i18n/i18n'
import type { CopilotDocV1 } from '../../../models/copilot.schema'
import { FormField } from '../../FormField'
import { EditorIntegerInput } from '../EditorIntegerInput'
import s from './EditorActions.module.css'

export const delayInputProps = { intOnly: true, min: 0, stepSize: 100, minorStepSize: 10, majorStepSize: 1000 }

// Labels and numeric constraints are shared, but the legacy v2 editor stores delays on adjacent actions.
export function useActionConditions() {
  const { EditorActionExecPredicate: t, EditorActionDelay: delay } = useTranslation().components.editor.action
  const timing = (label: string) => ({
    label,
    description: delay.delay_description,
    placeholder: label,
    ...delayInputProps,
  })
  return {
    kills: { label: t.kill_count_condition, description: t.kill_count_description, placeholder: t.kill_count, min: 0 },
    cooling: {
      label: t.cooldown_operator_condition,
      description: t.cooldown_description,
      placeholder: t.cooldown_count,
      min: 0,
    },
    costs: { label: t.cost_condition, description: t.cost_condition_description, placeholder: t.dp_cost, min: 0 },
    costChanges: {
      label: t.cost_change_condition,
      description: t.cost_change_description,
      placeholder: t.dp_change_amount,
    },
    preDelay: timing(delay.pre_delay),
    rearDelay: timing(delay.post_delay),
  }
}

const rows = [
  ['kills', 'cooling'],
  ['costs', 'costChanges'],
  ['preDelay', 'rearDelay'],
] as const

export function ActionConditions({ control }: { control: Control<CopilotDocV1.Action> }) {
  const prefix = useId()
  const fields = useActionConditions()
  const { errors } = useFormState({ control })
  return rows.map((row) => (
    <div key={row[0]} className={s.conditions}>
      {row.map((name) => {
        const id = prefix + name
        const { label, description, ...input } = fields[name]
        return (
          <FormField key={name} field={id} label={label} description={description} error={errors[name]}>
            <EditorIntegerInput control={control} name={name} NumericInputProps={{ ...input, id }} />
          </FormField>
        )
      })}
    </div>
  ))
}
