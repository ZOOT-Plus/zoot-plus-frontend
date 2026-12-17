import { produce } from 'immer'
import { useAtomValue } from 'jotai'

import { i18n } from '../../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../../models/copilot.schema'
import { isSameOperatorConfig, matchOperatorIdentity } from '../../../../../models/operator'
import { OperatorFilterProvider } from '../../../../editor/operator/sheet/sheetOperator/SheetOperatorFilterProvider'
import { editorAtoms, useEdit } from '../../../core/editor-state'
import { createOperator } from '../../../core/models/operator'
import { SheetList } from './SheetList'

export const OperatorSheet = () => {
  const opers = useAtomValue(editorAtoms.operators)
  const groups = useAtomValue(editorAtoms.groups)
  const edit = useEdit()

  const submitOperators = (operators: CopilotDocV1.Operator[], fromFavorites: boolean) => {
    edit((get, set, skip) => {
      const operation = get(editorAtoms.operation)
      const activeGroupId = get(editorAtoms.activeGroupIdAtom)
      let added = false
      const next = produce(operation, (draft) => {
        const lists = [draft.opers, ...draft.groups.map((group) => group.opers)]
        const target = draft.groups.find((group) => group.id === activeGroupId)?.opers ?? draft.opers
        operators.forEach((operator) => {
          for (const list of lists) {
            const index = list.findIndex((op) => matchOperatorIdentity(op, operator))
            if (index === -1) continue
            if (fromFavorites && !isSameOperatorConfig(list[index], operator)) {
              list[index] = { ...operator, id: list[index].id }
            }
            return
          }
          target.push(createOperator(operator, !fromFavorites))
          added = true
        })
      })
      if (next === operation) return skip
      set(editorAtoms.operation, next)
      return added
        ? { action: 'add-operator', desc: i18n.actions.editor2.add_operator }
        : { action: 'update-operator', desc: i18n.actions.editor2.update_operator }
    })
  }

  const removeOperators = (ids: string[]) => {
    edit((_, set) => {
      set(editorAtoms.operators, (prev) => prev.filter((op) => !ids.includes(op.id)))
      return { action: 'remove-operator', desc: i18n.actions.editor2.delete_operator }
    })
  }

  return (
    <OperatorFilterProvider existedOperators={opers} existedGroups={groups}>
      <SheetList opers={opers} groups={groups} submitOperators={submitOperators} removeOperators={removeOperators} />
    </OperatorFilterProvider>
  )
}
