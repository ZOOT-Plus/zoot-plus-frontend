import { Button } from '@blueprintjs/core'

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
  const { existedOperators, existedGroups, submitOperatorInSheet, removeOperator } = useSheet()

  const selectedIndices = existedOperators.flatMap((op, i) =>
    items.some(({ operator }) => matchOperatorIdentity(op, operator)) ? [i] : [],
  )
  // v1 rejects new names already used anywhere in the sheet, including groups.
  const taken = new Set(existedOperators.map((op) => op.name))
  existedGroups.forEach((group) => group.opers?.forEach((op) => taken.add(op.name)))
  const missing = items.filter(({ operator }) => !taken.has(operator.name))
  const selectAll = () => missing.forEach(({ operator }) => submitOperatorInSheet(operator))
  const cancelAll = () => removeOperator(selectedIndices)

  return (
    <>
      <Button
        minimal
        icon="circle"
        disabled={!selectedIndices.length}
        title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorMutipleSelect.deselect_all_operators({
          count: existedOperators.length,
        })}
        onClick={cancelAll}
      />
      <Button
        minimal
        icon="selection"
        title={t.components.editor.operator.sheet.sheetOperator.toolbox.OperatorMutipleSelect.select_all_operators({
          count: items.length,
        })}
        disabled={!missing.length}
        onClick={selectAll}
      />
    </>
  )
}
