import { Button } from 'components/ui/Button'
import { Circle, SquareDashed } from 'lucide-react'
import { useTranslation } from 'i18n/i18n'

interface BulkSelectionProps {
  count: number
  selectedCount: number
  selectAllDisabled: boolean
  onSelectAll: () => void
  onDeselectAll?: () => void
}

export function BulkSelection({
  count,
  selectedCount,
  selectAllDisabled,
  onSelectAll,
  onDeselectAll,
}: BulkSelectionProps) {
  const t = useTranslation().components.editor.operator.sheet.sheetOperator.toolbox.OperatorMutipleSelect
  return (
    <>
      {onDeselectAll && (
        <Button
          minimal
          icon={Circle}
          disabled={!selectedCount}
          title={t.deselect_all_operators({ count: selectedCount })}
          onClick={onDeselectAll}
        />
      )}
      <Button
        minimal
        icon={SquareDashed}
        title={t.select_all_operators({ count })}
        disabled={selectAllDisabled}
        onClick={onSelectAll}
      />
    </>
  )
}
