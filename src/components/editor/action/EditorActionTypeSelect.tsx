import { Button } from 'components/ui/Button'
import { ChevronsUpDown, Slash } from 'lucide-react'
import { useController } from 'react-hook-form'

import { DetailedSelect } from 'components/editor-shared/DetailedSelect'
import { EditorFieldProps } from 'components/editor/EditorFieldProps'
import type { CopilotDocV1 } from 'models/copilot.schema'

import { useTranslation } from '../../../i18n/i18n'
import { ACTION_TYPE_ITEMS, findActionType } from '../../../models/types'

export const EditorActionTypeSelect = (props: EditorFieldProps<CopilotDocV1.Action, CopilotDocV1.Type>) => {
  const t = useTranslation()
  const {
    field: { onChange, onBlur, value, ref },
  } = useController({
    rules: {
      required: t.components.editor.action.EditorActionTypeSelect.select_action_type_required,
    },
    ...props,
  })

  const selectedAction = findActionType(value)

  return (
    <DetailedSelect
      items={ACTION_TYPE_ITEMS}
      onItemSelect={(item) => {
        onChange(item.value)
      }}
      value={selectedAction.value}
    >
      <Button
        large
        icon={selectedAction?.icon || Slash}
        text={selectedAction ? selectedAction.title() : t.components.editor.action.EditorActionTypeSelect.select_action}
        rightIcon={ChevronsUpDown}
        onBlur={onBlur}
        ref={ref}
      />
    </DetailedSelect>
  )
}
