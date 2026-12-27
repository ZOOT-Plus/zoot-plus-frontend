import { Button } from 'components/ui/Button'
import { Circle, SquareDashed } from 'lucide-react'
import { FC } from 'react'

import { matchOperatorIdentity } from 'models/operator'

import { useTranslation } from '../../../../../../i18n/i18n'
import { useSheet } from '../../SheetProvider'
import { useOperatorFilterProvider } from '../SheetOperatorFilterProvider'

export interface OperatorMutipleSelectProp {}

export const OperatorMutipleSelect: FC<OperatorMutipleSelectProp> = () => {
  const t = useTranslation()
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
  const selectAll = () =>
    submitOperators ? submitOperators(missing, !!items[0]?.favoriteId) : missing.forEach(submitOperatorInSheet)
  const cancelAll = () => removeOperator(selectedIndices)

  return (
    <>
      <Button
        minimal
        icon={Circle}
        disabled={!selectedIndices.length}
        title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorMutipleSelect.deselect_all_operators({
          count: existedOperators.length,
        })}
        onClick={cancelAll}
      />
      <Button
        minimal
        icon={SquareDashed}
        title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorMutipleSelect.select_all_operators({
          count: items.length,
        })}
        disabled={!missing.length}
        onClick={selectAll}
      />
    </>
  )
}
