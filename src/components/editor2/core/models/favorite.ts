import { atom, PrimitiveAtom, useSetAtom } from 'jotai'
import { useAtomCallback } from 'jotai/utils'
import { uniqueId } from 'lodash-es'
import { useCallback } from 'react'
import { SetOptional } from 'type-fest'

import { i18n } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { CopilotType } from '../../../../models/operation'
import { findDuplicateOperator, getOperatorConfig, isSameOperatorConfig } from '../../../../models/operator'
import { FavGroup, favGroupAtom } from '../../../../store/useFavGroups'
import { FavOperator, favOperatorAtom } from '../../../../store/useFavOperators'
import { AppToaster } from '../../../Toaster'
import { EditorGroup, EditorOperator, editorAtoms, useEdit } from '../editor-state'
import { WithId } from '../reconciliation'
import { availableGroupName, createGroup } from './group'
import { createOperator, warnDuplicateOperator } from './operator'

const favOperatorCache = new WeakMap<FavOperator, WithId<FavOperator>>()
const favOperatorReverseCache = new WeakMap<WithId<FavOperator> | EditorOperator, FavOperator>()
export const editorFavOperatorsAtom = atom(
  (get) =>
    get(favOperatorAtom).map((operator) => {
      const cached = favOperatorCache.get(operator)
      if (cached) {
        return cached
      }
      const newOperator = { ...operator, id: uniqueId() }
      favOperatorCache.set(operator, newOperator)
      favOperatorReverseCache.set(newOperator, operator)
      return newOperator
    }),
  (
    get,
    set,
    update:
      | (WithId<FavOperator> | EditorOperator)[]
      | ((prev: WithId<FavOperator>[]) => (WithId<FavOperator> | EditorOperator)[]),
  ) => {
    if (typeof update === 'function') {
      update = update(get(editorFavOperatorsAtom))
    }
    const newOperators = update.map((operator) => {
      const cached = favOperatorReverseCache.get(operator)
      if (cached) {
        return cached
      }
      const { id, ...newOperator } = { ...operator, id: '' }
      favOperatorCache.set(newOperator, operator)
      favOperatorReverseCache.set(operator, newOperator)
      return newOperator
    })

    // 检查有没有多余的属性
    0 as unknown as FavOperator[] satisfies typeof newOperators
    set(favOperatorAtom, newOperators)
  },
)

const favGroupCache = new WeakMap<FavGroup, WithId<FavGroup>>()
const favGroupReverseCache = new WeakMap<WithId<FavGroup> | EditorGroup, FavGroup>()
export const editorFavGroupsAtom = atom(
  (get) =>
    get(favGroupAtom).map((group) => {
      const cached = favGroupCache.get(group)
      if (cached) {
        return cached
      }
      const newGroup = { ...group, id: uniqueId() }
      favGroupCache.set(group, newGroup)
      favGroupReverseCache.set(newGroup, group)
      return newGroup
    }),
  (
    get,
    set,
    update: (WithId<FavGroup> | EditorGroup)[] | ((prev: WithId<FavGroup>[]) => (WithId<FavGroup> | EditorGroup)[]),
  ) => {
    if (typeof update === 'function') {
      update = update(get(editorFavGroupsAtom))
    }
    const newGroups = update.map((group) => {
      const cached = favGroupReverseCache.get(group)
      if (cached) {
        return cached
      }
      const { id, ...newGroup } = {
        ...group,
        id: '',
        opers: group.opers?.map((operator: CopilotDocV1.Operator | EditorOperator) => {
          const { id, ...newOperator } = {
            ...operator,
            id: '',
          }
          return newOperator
        }),
      }
      favGroupCache.set(newGroup, group)
      favGroupReverseCache.set(group, newGroup)
      return newGroup
    })

    // 检查有没有多余的属性
    0 as unknown as FavGroup satisfies SetOptional<(typeof newGroups)[number], 'opers'>
    set(favGroupAtom, newGroups)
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

  const removeFavoriteOperator = (operator: CopilotDocV1.Operator) => {
    setEditorFavOperators((prev) => {
      const index = prev.findIndex((fav) => isSameOperatorConfig(fav, operator))
      return prev.filter((_, i) => i !== index)
    })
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
