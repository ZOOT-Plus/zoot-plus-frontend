import { produce } from 'immer'
import { useAtomValue } from 'jotai'
import { useCallback, useMemo } from 'react'

import { i18n } from '../../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../../models/copilot.schema'
import { isSameOperatorConfig, matchOperatorIdentity } from '../../../../../models/operator'
import { OperatorFilterProvider } from '../../../../editor/operator/sheet/sheetOperator/SheetOperatorFilterProvider'
import { EditorGroup, EditorOperator, editorAtoms, useEdit } from '../../../core/editor-state'
import { createOperator } from '../../../core/models/operator'
import { SheetList } from './SheetList'

function operatorLists(opers: EditorOperator[], groups: EditorGroup[], activeGroupId?: string) {
  const active = groups.find((group) => group.id === activeGroupId)
  return active ? [active.opers] : [opers, ...groups.map((group) => group.opers)]
}

function findMatch(lists: EditorOperator[][], operator: CopilotDocV1.Operator, fromFavorites: boolean) {
  let fallback
  for (const list of lists) {
    const index = list.findIndex((op) => matchOperatorIdentity(op, operator))
    if (index < 0) continue
    // Outside quick edit a different group may already have the exact favorite.
    if (!fromFavorites || isSameOperatorConfig(list[index], operator)) return { list, index, selected: true }
    fallback ??= { list, index, selected: false }
  }
  return fallback
}

export const OperatorSheet = () => {
  const opers = useAtomValue(editorAtoms.operators)
  const groups = useAtomValue(editorAtoms.groups)
  const activeGroupId = useAtomValue(editorAtoms.activeGroupIdAtom)
  const lists = useMemo(() => operatorLists(opers, groups, activeGroupId), [opers, groups, activeGroupId])
  const candidates = useMemo(() => lists.flat(), [lists])
  const getSelection = useCallback(
    (operator: CopilotDocV1.Operator, fromFavorites: boolean) => {
      const match = findMatch(lists, operator, fromFavorites)
      if (!match) return { selected: false, grouped: false }
      return {
        selected: match.selected,
        grouped: match.selected && match.list !== opers,
        id: match.list[match.index].id,
      }
    },
    [lists, opers],
  )
  const isSelected = useCallback(
    (operator: CopilotDocV1.Operator, fromFavorites: boolean) => getSelection(operator, fromFavorites).selected,
    [getSelection],
  )
  const edit = useEdit()

  const submitOperators = (operators: CopilotDocV1.Operator[], fromFavorites: boolean) => {
    edit((get, set, skip) => {
      const operation = get(editorAtoms.operation)
      let added = false
      const next = produce(operation, (draft) => {
        const lists = operatorLists(draft.opers, draft.groups, activeGroupId)
        operators.forEach((operator) => {
          const match = findMatch(lists, operator, fromFavorites)
          if (!match) {
            lists[0].push(createOperator(operator, !fromFavorites))
            added = true
          } else if (!match.selected) {
            const { list, index } = match
            list[index] = { ...operator, id: list[index].id }
          }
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
    <OperatorFilterProvider existedOperators={candidates} isSelected={isSelected}>
      <SheetList getSelection={getSelection} submitOperators={submitOperators} removeOperators={removeOperators} />
    </OperatorFilterProvider>
  )
}
