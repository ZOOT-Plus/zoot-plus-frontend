import { Button } from 'components/ui/Button'
import { IconValue } from 'components/ui/Icon'
import { MenuItem } from 'components/ui/Menu'
import { Select } from 'components/ui/Select'
import { ChevronsUpDown, Settings } from 'lucide-react'
import { useMemo } from 'react'
import { useController } from 'react-hook-form'

import { EditorFieldProps } from 'components/editor/EditorFieldProps'
import type { CopilotDocV1 } from 'models/copilot.schema'

import { useTranslation } from '../../../i18n/i18n'

interface EditorOperatorSkillChoice {
  icon?: IconValue
  title: string
  value: number | null
}

interface EditorOperatorSkillProps extends EditorFieldProps<CopilotDocV1.Operator, number> {}

export const EditorOperatorSkill = ({ name, control }: EditorOperatorSkillProps) => {
  const t = useTranslation()

  const {
    field: { onChange, onBlur, value, ref },
  } = useController({
    name,
    control,
  })

  const items = useMemo<EditorOperatorSkillChoice[]>(
    () => [
      {
        icon: Settings,
        title: t.components.editor.operator.EditorOperatorSkill.skill_number({
          count: 0,
        }),
        value: 0,
      },
      {
        icon: Settings,
        title: t.components.editor.operator.EditorOperatorSkill.skill_number({
          count: 1,
        }),
        value: 1,
      },
      {
        icon: Settings,
        title: t.components.editor.operator.EditorOperatorSkill.skill_number({
          count: 2,
        }),
        value: 2,
      },
      {
        icon: Settings,
        title: t.components.editor.operator.EditorOperatorSkill.skill_number({
          count: 3,
        }),
        value: 3,
      },
    ],
    [t],
  )

  const selected = items.find((item) => item.value === (value ?? 0))

  return (
    <Select<EditorOperatorSkillChoice>
      filterable={false}
      resetOnSelect={true}
      items={items}
      itemRenderer={(action, { handleClick, handleFocus, modifiers }) => (
        <MenuItem
          active={modifiers.active}
          selected={action === selected}
          key={action.value}
          onClick={handleClick}
          onFocus={handleFocus}
          icon={action.icon}
          text={action.title}
        />
      )}
      onItemSelect={(item) => {
        onChange(item.value)
      }}
    >
      <Button icon={selected?.icon} text={selected?.title} rightIcon={ChevronsUpDown} onBlur={onBlur} ref={ref} />
    </Select>
  )
}
