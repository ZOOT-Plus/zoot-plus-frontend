import { Button } from 'components/ui/Button'
import { Icon } from 'components/ui/Icon'
import { Popover, Tooltip } from 'components/ui/Popover'
import { CircleHelp, Info } from 'lucide-react'
import clsx from 'clsx'
import { useForm, useWatch } from 'react-hook-form'

import { FormField } from 'components/FormField'
import { CopilotDocV1 } from 'models/copilot.schema'
import { findOperatorSkillUsage } from 'models/operator'

import { useTranslation } from '../../../../i18n/i18n'
import { EditorOperatorSkill } from '../EditorOperatorSkill'
import { EditorOperatorSkillTimes } from '../EditorOperatorSkillTimes'
import { EditorOperatorSkillUsage } from '../EditorOperatorSkillUsage'
import { Operator } from '../EditorSheet'
import s from './SheetOperator.module.css'

interface SkillAboutProps {
  operator: Operator
  onSkillChange: (value: Operator) => void
}

export function SkillAboutTrigger(props: SkillAboutProps) {
  const { skill, skillUsage, skillTimes } = props.operator
  const t = useTranslation()
  return (
    <div onClick={(event) => event.stopPropagation()} role="presentation">
      <Popover content={<SkillForm {...props} />}>
        <button type="button" className={clsx(s.status, s.editable)}>
          {!skill && <Icon icon={Info} size={12} className={s.info} />}
          <span>
            {skill
              ? t.models.operator.skill_number({ count: skill })
              : t.components.editor.operator.sheet.SheetOperatorSkillAbout.not_set}
            {skillUsage !== undefined && ' ·'}
          </span>
          {skillUsage !== undefined && (
            <Icon icon={findOperatorSkillUsage(skillUsage).icon} className={s.usage} size={12} />
          )}
          {skillTimes ? <span>×{skillTimes}</span> : null}
        </button>
      </Popover>
    </div>
  )
}

function SkillForm({ operator, onSkillChange }: SkillAboutProps) {
  const t = useTranslation().components.editor.operator.sheet.SheetOperatorSkillAbout
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Operator>({
    defaultValues: operator,
  })

  const needSkillTime = useWatch({ control, name: 'skillUsage' }) === CopilotDocV1.SkillUsageType.ReadyToUseTimes

  return (
    <form
      onSubmit={handleSubmit(({ skill, skillTimes, skillUsage }) =>
        onSkillChange({
          ...operator,
          skill: skill ?? 1,
          skillUsage: skillUsage ?? 0,
          skillTimes: needSkillTime ? skillTimes || 1 : undefined,
        }),
      )}
    >
      <div className={s.skills}>
        <FormField label={t.skill} field="skill" error={errors.skill} className={s.skillField}>
          <EditorOperatorSkill control={control} name="skill" />
        </FormField>
        <FormField label={t.skill_usage} field="skillUsage" error={errors.skillUsage}>
          <EditorOperatorSkillUsage control={control} name="skillUsage" />
        </FormField>
      </div>

      {needSkillTime && (
        <FormField label={t.skill_usage_count} field="skillTimes" error={errors.skillTimes}>
          <EditorOperatorSkillTimes control={control} name="skillTimes" />
        </FormField>
      )}
      <div className={s.skillActions}>
        <Button text={t.confirm} type="submit" data-dismiss-popover="" />
        <Tooltip content={t.default_settings_tooltip} className={s.help}>
          <Icon icon={CircleHelp} />
        </Tooltip>
      </div>
    </form>
  )
}
