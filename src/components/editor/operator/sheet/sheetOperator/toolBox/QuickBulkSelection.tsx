import { matchOperatorIdentity } from 'models/operator'
import { useSheet } from '../../SheetProvider'
import { useOperatorFilterProvider } from '../SheetOperatorFilterProvider'
import { BulkSelection } from './BulkSelection'

export function QuickBulkSelection() {
  const {
    operatorFiltered: { data: items },
  } = useOperatorFilterProvider()
  const { existedOperators, existedGroups, submitOperatorInSheet, submitOperators, removeOperator } = useSheet()
  const selectedIndices = existedOperators.flatMap((op, i) =>
    items.some(({ operator }) => matchOperatorIdentity(op, operator)) ? [i] : [],
  )
  const taken = [...existedOperators, ...existedGroups.flatMap((group) => group.opers ?? [])]
  const missing = items.flatMap(({ operator }) => {
    // v1 only supports one entry per name. In v2 different roles can coexist.
    if (taken.some((op) => (submitOperators ? matchOperatorIdentity(op, operator) : op.name === operator.name)))
      return []
    taken.push(operator)
    return [operator]
  })
  return (
    <BulkSelection
      count={items.length}
      selectedCount={selectedIndices.length}
      selectAllDisabled={!missing.length}
      onDeselectAll={() => removeOperator(selectedIndices)}
      onSelectAll={() =>
        submitOperators ? submitOperators(missing, !!items[0]?.favoriteId) : missing.forEach(submitOperatorInSheet)
      }
    />
  )
}
