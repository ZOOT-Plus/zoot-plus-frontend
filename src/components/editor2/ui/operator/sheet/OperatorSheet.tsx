import { produce } from 'immer'
import { useAtom } from 'jotai'
import { uniqueId } from 'lodash-es'

import { i18n } from '../../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../../models/copilot.schema'
import { SheetProvider } from '../../../../editor/operator/sheet/SheetProvider'
import { OperatorFilterProvider } from '../../../../editor/operator/sheet/sheetOperator/SheetOperatorFilterProvider'
import { EditorGroup, EditorOperation, EditorOperator, editorAtoms, useEdit } from '../../../core/editor-state'
import { createGroup } from '../../../core/models/group'
import { createOperator } from '../../../core/models/operator'
import { SheetList } from './SheetList'

// TODO: 兼容性处理，以后要去掉
const ensureEditorOperator = (operation: EditorOperation, operator: CopilotDocV1.Operator): EditorOperator => {
  const operatorWithId = operator as CopilotDocV1.Operator & { id?: string }
  if (operatorWithId.id) {
    return operatorWithId as EditorOperator
  }
  if (operator._id) {
    const { _id, ...rest } = operator
    return { ...rest, id: uniqueId() }
  }
  const matchedOperator = operation.opers.find((op) => op.name === operator.name)
  if (matchedOperator) {
    return matchedOperator
  }
  for (const group of operation.groups) {
    const matchedOperator = group.opers.find((op) => op.name === operator.name)
    if (matchedOperator) {
      return matchedOperator
    }
  }
  return { ...operator, id: uniqueId() }
}

const ensureEditorGroup = (operation: EditorOperation, group: CopilotDocV1.Group): EditorGroup => {
  if (group._id) {
    const { _id, ...rest } = group
    return {
      ...rest,
      id: uniqueId(),
      opers: rest.opers?.map((o) => ensureEditorOperator(operation, o)) ?? [],
    }
  }
  const matchedGroup = operation.groups.find((g) => g.name === group.name)
  if (matchedGroup) {
    return matchedGroup
  }
  return {
    ...group,
    id: uniqueId(),
    opers: group.opers?.map((op) => ensureEditorOperator(operation, op)) || [],
  }
}

export const OperatorSheet = () => {
  const [operators] = useAtom(editorAtoms.operators)
  const [groups] = useAtom(editorAtoms.groups)
  const edit = useEdit()

  const submitOperator = (_operator: CopilotDocV1.Operator) => {
    edit((get, set, skip) => {
      let checkpoint = skip
      const operation = get(editorAtoms.operation)
      const operator = ensureEditorOperator(operation, _operator)

      const newOperation = produce(operation, (draft) => {
        const targetOperatorIndex = draft.opers.findIndex((op) => op.id === operator.id)
        if (targetOperatorIndex !== -1) {
          draft.opers[targetOperatorIndex] = operator
          checkpoint = {
            action: 'update-operator',
            desc: i18n.actions.editor2.update_operator,
          }
          return
        }

        for (const group of draft.groups) {
          const targetOperatorIndex = group.opers.findIndex((op) => op.id === operator.id)
          if (targetOperatorIndex !== -1) {
            group.opers[targetOperatorIndex] = operator
            checkpoint = {
              action: 'update-operator',
              desc: i18n.actions.editor2.update_operator,
            }
            return
          }
        }

        const newOperator = createOperator(operator)
        const activeGroupId = get(editorAtoms.activeGroupIdAtom)
        if (activeGroupId) {
          const activeGroup = draft.groups.find((g) => g.id === activeGroupId)
          activeGroup?.opers.push(newOperator)
        } else {
          draft.opers.push(newOperator)
        }
        checkpoint = {
          action: 'add-operator',
          desc: i18n.actions.editor2.add_operator,
        }
      })
      set(editorAtoms.operation, newOperation)
      return checkpoint
    })
    return true
  }

  const submitGroup = (_group: CopilotDocV1.Group) => {
    edit((get, set, skip) => {
      let checkpoint = skip
      const operation = get(editorAtoms.operation)
      const group = ensureEditorGroup(operation, _group)

      const newOperation = produce(operation, (draft) => {
        const targetGroup = draft.groups.find((g) => g.id === group.id)
        if (targetGroup) {
          Object.assign(targetGroup, group)
          checkpoint = {
            action: 'update-group',
            desc: i18n.actions.editor2.update_group,
          }
        } else {
          draft.groups.push(createGroup(group))
          checkpoint = {
            action: 'add-group',
            desc: i18n.actions.editor2.add_group,
          }
        }
      })
      set(editorAtoms.operation, newOperation)
      return checkpoint
    })
    return true
  }

  const removeOperator = (index: number | number[] | undefined) => {
    if (index === undefined || index === -1) return
    if (typeof index === 'number') {
      index = [index]
    }
    edit((get, set) => {
      set(editorAtoms.operation, (operation) =>
        produce(operation, (draft) => {
          draft.opers = draft.opers.filter((_, i) => !index.includes(i))
        }),
      )
      return {
        action: 'remove-operator',
        desc: i18n.actions.editor2.delete_operator,
      }
    })
  }

  const removeGroup = (index: number | number[] | undefined) => {
    if (index === undefined || index === -1) return
    if (typeof index === 'number') {
      index = [index]
    }
    edit((get, set) => {
      set(editorAtoms.operation, (operation) =>
        produce(operation, (draft) => {
          draft.groups = draft.groups.filter((_, i) => !index.includes(i))
        }),
      )
      return {
        action: 'remove-group',
        desc: i18n.actions.editor2.delete_group,
      }
    })
  }

  return (
    <SheetProvider
      submitOperator={submitOperator}
      submitGroup={submitGroup}
      existedOperators={operators}
      existedGroups={groups}
      removeOperator={removeOperator}
      removeGroup={removeGroup}
    >
      <OperatorFilterProvider>
        <SheetList />
      </OperatorFilterProvider>
    </SheetProvider>
  )
}
