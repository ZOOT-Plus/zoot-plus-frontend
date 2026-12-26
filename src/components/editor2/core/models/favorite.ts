import { atom, PrimitiveAtom, useSetAtom } from 'jotai'
import { useAtomCallback } from 'jotai/utils'
import { omit, uniqueId } from 'lodash-es'
import { useCallback } from 'react'

import { i18n } from '../../../../i18n/i18n'
import { CopilotType } from '../../../../models/operation'
import { findDuplicateOperator, getOperatorConfig } from '../../../../models/operator'
import { FavGroup, favGroupAtom } from '../../../../store/useFavGroups'
import { FavOperator, favOperatorAtom, favOperatorsWithIdAtom } from '../../../../store/useFavOperators'
import { AppToaster } from '../../../Toaster'
import { EditorGroup, EditorOperator, editorAtoms, useEdit } from '../editor-state'
import { WithId } from '../reconciliation'
import { availableGroupName, createGroup } from './group'
import { createOperator, warnDuplicateOperator } from './operator'

export const editorFavOperatorsAtom: PrimitiveAtom<WithId<FavOperator>[]> = atom(
  (get) => get(favOperatorsWithIdAtom),
  (get, set, update) =>
    set(favOperatorAtom, typeof update === 'function' ? update(get(editorFavOperatorsAtom)) : update),
)

export const editorFavGroupsAtom: PrimitiveAtom<WithId<FavGroup>[]> = atom(
  (get) => get(favGroupAtom).map((group) => ({ ...group, id: uniqueId() })),
  (get, set, update) => {
    const groups = typeof update === 'function' ? update(get(editorFavGroupsAtom)) : update
    set(
      favGroupAtom,
      groups.map((group) => ({
        ...group,
        opers: group.opers?.map((op) => omit(op, 'id', '_id')),
      })),
    )
  },
)

function notifyRemoval() {
  AppToaster.show({ message: i18n.components.editor2.OperatorItem.removed_from_favorites, intent: 'success' })
}

export function useFavoriteOperatorControls() {
  const setEditorFavOperators = useSetAtom(editorFavOperatorsAtom)
  const addFavoriteOperator = useCallback(
    (operator: EditorOperator) => {
      setEditorFavOperators((prev) => [...prev, operator])
      AppToaster.show({
        message: i18n.components.editor2.OperatorItem.added_to_favorites,
        intent: 'success',
      })
    },
    [setEditorFavOperators],
  )

  const removeFavoriteOperator = (id: string) => {
    setEditorFavOperators((prev) => prev.filter((fav) => fav.id !== id))
    notifyRemoval()
  }

  return { addFavoriteOperator, removeFavoriteOperator }
}

export function useFavoriteGroupControls() {
  const setEditorFavGroups = useSetAtom(editorFavGroupsAtom)
  const addFavoriteGroup = useCallback(
    (group: EditorGroup, replaceId?: string) => {
      const duplicate = findDuplicateOperator(group.opers)
      if (duplicate) return warnDuplicateOperator(duplicate)
      setEditorFavGroups((prev) =>
        replaceId ? prev.map((fav) => (fav.id === replaceId ? group : fav)) : [...prev, group],
      )
      AppToaster.show({
        message: i18n.components.editor2.GroupItem.added_to_favorites,
        intent: 'success',
      })
    },
    [setEditorFavGroups],
  )

  const removeFavoriteGroup = (id: string) => {
    setEditorFavGroups((prev) => prev.filter((fav) => fav.id !== id))
    notifyRemoval()
  }

  return { addFavoriteGroup, removeFavoriteGroup }
}

export function useApplyFavoriteGroup() {
  const edit = useEdit()
  const applyFavoriteGroup = useAtomCallback(
    useCallback(
      (
        get,
        set,
        groupAtom: PrimitiveAtom<EditorGroup> | null,
        favGroup: FavGroup,
        mode: 'determine' | 'append' | 'overwrite',
      ) => {
        if (groupAtom && !favGroup.opers?.length) return
        const group = groupAtom ? get(groupAtom) : createGroup()
        if (mode === 'determine' && group.opers.length) throw new FavoriteGroupOperatorsConflictError()
        const members = (favGroup.opers ?? []).map((op) => createOperator(getOperatorConfig(op), false))
        const opers = mode === 'append' ? [...group.opers, ...members] : members
        const duplicate = findDuplicateOperator(opers)
        if (duplicate) return warnDuplicateOperator(duplicate)
        const name =
          get(editorAtoms.metadata).type === CopilotType.VIDEO
            ? favGroup.name
            : availableGroupName(favGroup.name, [
                ...get(editorAtoms.operators),
                ...get(editorAtoms.groups).filter((g) => g.id !== group.id),
              ])
        const next = { ...group, name, opers }

        edit(() => {
          if (!groupAtom) {
            set(editorAtoms.groups, (prev) => [...prev, next])
            return { action: 'add-group', desc: i18n.actions.editor2.add_group }
          }
          set(groupAtom, next)
          return {
            action: 'set-group-from-fav',
            desc: i18n.actions.editor2.set_group_from_fav,
          }
        })
      },
      [edit],
    ),
  )
  return applyFavoriteGroup
}

export class FavoriteGroupOperatorsConflictError extends Error {
  name = 'FavoriteGroupOperatorsConflictError'
}
