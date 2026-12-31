import { Button } from 'components/ui/Button'
import { ChevronsUpDown, Slash } from 'lucide-react'
import { useController } from 'react-hook-form'

import { DetailedSelect, DetailedSelectChoice, DetailedSelectItem } from 'components/editor-shared/DetailedSelect'
import { EditorFieldProps } from 'components/editor/EditorFieldProps'
import type { CopilotDocV1 } from 'models/copilot.schema'

import { useTranslation } from '../../../i18n/i18n'
import { operatorSkillUsages } from '../../../models/operator'

export const EditorOperatorSkillUsage = <T extends CopilotDocV1.Operator | CopilotDocV1.ActionSkillUsage>({
  name,
  control,
  ...controllerProps
}: EditorFieldProps<T, CopilotDocV1.SkillUsageType>) => {
  const t = useTranslation()

  const {
    field: { onChange, onBlur, value, ref },
  } = useController({
    name,
    control,
    ...controllerProps,
  })

  const selectedAction = operatorSkillUsages.find(
    (action) => action.type === 'choice' && action.value === (value ?? 0),
  ) as DetailedSelectChoice | undefined

  return (
    <DetailedSelect
      items={operatorSkillUsages as DetailedSelectItem[]}
      onItemSelect={(item) => {
        onChange(item.value)
      }}
      value={selectedAction?.value}
    >
      <Button
        icon={selectedAction?.icon || Slash}
        text={
          selectedAction
            ? typeof selectedAction.title === 'function'
              ? selectedAction.title()
              : selectedAction.title
            : t.components.editor.operator.EditorOperatorSkillUsage.select_skill_usage
        }
        rightIcon={ChevronsUpDown}
        onBlur={onBlur}
        ref={ref}
      />
    </DetailedSelect>
  )
}
