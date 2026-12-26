import { useAtomValue } from 'jotai'
import { useMemo } from 'react'

import { i18n } from '../../../i18n/i18n'
import { findDuplicateOperator } from '../../../models/operator'
import { AppToaster } from '../../Toaster'
import { EditorSheetTrigger, Group, Operator } from '../../editor/operator/EditorSheet'
import { EditorOperator, editorAtoms, useEdit } from '../core/editor-state'
import { useApplyFavoriteGroup } from '../core/models/favorite'
import { createGroup, isGroupNameTaken } from '../core/models/group'
import { createOperator, warnDuplicateOperator } from '../core/models/operator'
import { useOperatorSheet } from '../core/models/operatorSheet'

// The shared v1 sheet calls its transient row IDs _id. Never store those in the v2 document.
function sheetOperator({ id, ...operator }: EditorOperator): Operator {
  return { ...operator, _id: id }
}

function editorOperator({ _id, ...operator }: Operator): EditorOperator {
  return _id ? { ...operator, id: _id } : createOperator(operator, false)
}

export const LegacyQuickEditDrawer = () => {
  const operators = useAtomValue(editorAtoms.operators)
  const groups = useAtomValue(editorAtoms.groups)
  const { type } = useAtomValue(editorAtoms.metadata)
  const { isSelected, submitOperators, removeOperators } = useOperatorSheet()
  const applyFavorite = useApplyFavoriteGroup()
  const edit = useEdit()

  const existedOperators = useMemo(() => operators.map(sheetOperator), [operators])
  const existedGroups = useMemo(
    () =>
      groups.map(({ id, name, opers }) => ({
        _id: id,
        name,
        opers: opers.map(sheetOperator),
      })),
    [groups],
  )

  const submitGroup = ({ _id, name, opers = [] }: Group) => {
    const current = groups.find((group) => group.id === _id)
    if (_id && !current) return false
    name = name.trim()
    const labels = i18n.components.editor.operator
    if (!name || (name !== current?.name && isGroupNameTaken({ groups, opers: operators }, type, name, _id))) {
      AppToaster.show({
        message: name ? labels.EditorPerformer.group_already_exists : labels.sheet.SheetGroup.group_name_empty,
        intent: 'danger',
      })
      return false
    }
    const duplicate = findDuplicateOperator(opers)
    if (duplicate) {
      warnDuplicateOperator(duplicate)
      return false
    }

    const members = opers.map(editorOperator)
    const target = { ...(current ?? createGroup()), name, opers: members }
    const moved = new Set(members.map((op) => op.id))
    const remaining = (list: EditorOperator[]) => list.filter((op) => !moved.has(op.id))
    edit((_, set) => {
      set(editorAtoms.operators, remaining)
      set(editorAtoms.groups, (prev) => {
        const next = prev.map((group) => {
          if (group.id === target.id) return target
          return group.opers.some((op) => moved.has(op.id)) ? { ...group, opers: remaining(group.opers) } : group
        })
        if (!current) next.push(target)
        return next
      })
      return current
        ? { action: 'update-group', desc: i18n.actions.editor2.update_group }
        : { action: 'add-group', desc: i18n.actions.editor2.add_group }
    })
    return true
  }

  return (
    <EditorSheetTrigger
      existedOperators={existedOperators}
      existedGroups={existedGroups}
      isSelected={isSelected}
      submitOperators={submitOperators}
      submitOperator={(operator) => {
        if (!operator._id || !operators.some((op) => op.id === operator._id)) return false
        const updated = editorOperator(operator)
        edit((_, set) => {
          set(editorAtoms.operators, (prev) => prev.map((op) => (op.id === updated.id ? updated : op)))
          return { action: 'update-operator', desc: i18n.actions.editor2.update_operator }
        })
        return true
      }}
      removeOperator={(index) => {
        const indices = Array.isArray(index) ? index : [index]
        removeOperators(indices.flatMap((i) => (i === undefined ? [] : [operators[i].id])))
      }}
      submitGroup={submitGroup}
      applyFavoriteGroup={(group) => applyFavorite(null, group, 'overwrite')}
      removeGroup={(index) => {
        edit((_, set) => {
          set(editorAtoms.groups, (prev) => prev.filter((_, i) => i !== index))
          return { action: 'remove-group', desc: i18n.actions.editor2.delete_group }
        })
      }}
    />
  )
}
