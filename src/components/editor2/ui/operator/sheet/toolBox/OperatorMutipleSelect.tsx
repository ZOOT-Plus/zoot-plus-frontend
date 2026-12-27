import { Button } from 'components/ui/Button'
import { Circle, SquareDashed } from 'lucide-react'
import { FC } from 'react'

import { useTranslation } from '../../../../../../i18n/i18n'

interface OperatorMutipleSelectProp {
  count: number
  selectedCount: number
  selectAllDisabled: boolean
  onSelectAll: () => void
  onDeselectAll?: () => void
}

export const OperatorMutipleSelect: FC<OperatorMutipleSelectProp> = ({
  count,
  selectedCount,
  selectAllDisabled,
  onSelectAll,
  onDeselectAll,
}) => {
  const t = useTranslation()
  return (
    <>
      {onDeselectAll && (
        <Button
          minimal
          icon={Circle}
          disabled={!selectedCount}
          title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorMutipleSelect.deselect_all_operators({
            count: selectedCount,
          })}
          onClick={onDeselectAll}
        />
      )}
      <Button
        minimal
        icon={SquareDashed}
        title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorMutipleSelect.select_all_operators({
          count,
        })}
        disabled={selectAllDisabled}
        onClick={onSelectAll}
      />
    </>
  )
}
