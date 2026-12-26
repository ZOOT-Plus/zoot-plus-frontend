import { useAtomValue } from 'jotai'

import { OperatorFilterProvider } from '../../../../editor/operator/sheet/sheetOperator/SheetOperatorFilterProvider'
import { editorAtoms } from '../../../core/editor-state'
import { useOperatorSheet } from '../../../core/models/operatorSheet'
import { SheetList } from './SheetList'

export const OperatorSheet = () => {
  const activeGroupId = useAtomValue(editorAtoms.activeGroupIdAtom)
  const { candidates, isSelected, getSelection, submitOperators, removeOperators } = useOperatorSheet(activeGroupId)

  return (
    <OperatorFilterProvider existedOperators={candidates} isSelected={isSelected}>
      <SheetList getSelection={getSelection} submitOperators={submitOperators} removeOperators={removeOperators} />
    </OperatorFilterProvider>
  )
}
