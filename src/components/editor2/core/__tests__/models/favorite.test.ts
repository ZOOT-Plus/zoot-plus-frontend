import { act, cleanup, renderHook } from '@testing-library/react'
import { atom, createStore } from 'jotai'
import { afterEach, describe, expect, it, vi } from 'vitest'

const toaster = vi.hoisted(() => ({ show: vi.fn() }))

vi.mock('../../../../Toaster', () => ({
  AppToaster: toaster,
}))

import { createStoreWrapper } from '../../../../../../tests/jotai'
import { favGroupAtom, type FavGroup } from '../../../../../store/useFavGroups'
import { favOperatorAtom } from '../../../../../store/useFavOperators'
import { editorAtoms, type EditorGroup } from '../../editor-state'
import {
  FavoriteGroupOperatorsConflictError,
  editorFavGroupsAtom,
  editorFavOperatorsAtom,
  useApplyFavoriteGroup,
  useFavoriteGroupControls,
  useFavoriteOperatorControls,
} from '../../models/favorite'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('favorite controls', () => {
  it('gives identical favorites stable, distinct IDs without persisting them', () => {
    const store = createStore()
    const operator = { name: '阿米娅', skill: 1 }
    const { result } = renderHook(useFavoriteOperatorControls, { wrapper: createStoreWrapper(store) })
    act(() => result.current.addFavoriteOperator({ id: 'first', ...operator }))
    act(() => result.current.addFavoriteOperator({ id: 'second', ...operator }))

    expect(toaster.show).toHaveBeenCalledWith(expect.objectContaining({ intent: 'success' }))
    expect(store.get(favOperatorAtom)).toEqual([operator, operator])
    const favorites = store.get(editorFavOperatorsAtom)
    expect(favorites.map(({ id }) => id)).toEqual([expect.any(String), expect.any(String)])
    expect(favorites[0].id).not.toBe(favorites[1].id)
    expect(store.get(editorFavOperatorsAtom)).toBe(favorites)

    act(() => store.set(editorFavOperatorsAtom, favorites))
    expect(store.get(favOperatorAtom)).toEqual([operator, operator])
  })

  it('round-trips groups without persisting group or member IDs', () => {
    const store = createStore()
    const { result } = renderHook(useFavoriteGroupControls, { wrapper: createStoreWrapper(store) })
    const group = { id: 'group', name: 'Squad', opers: [{ id: 'member', name: '芬' }] }
    act(() => result.current.addFavoriteGroup(group))

    expect(toaster.show).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ intent: 'success' }))
    const saved = [{ name: 'Squad', opers: [{ name: '芬' }] }]
    expect(store.get(favGroupAtom)).toEqual(saved)
    const groups = store.get(editorFavGroupsAtom)
    expect(groups[0].id).toBeTruthy()

    act(() => store.set(editorFavGroupsAtom, groups))
    expect(store.get(favGroupAtom)).toEqual(saved)
  })
})

describe('useApplyFavoriteGroup', () => {
  const favorite: FavGroup = {
    name: 'Favorite squad',
    opers: [{ name: 'Favorite operator' }],
  }

  it('rejects an append with a duplicate identity without changing the target', () => {
    const store = createStore()
    const group = { id: 'g', name: 'Old', opers: [{ id: 'op', name: 'Favorite operator', skill: 2 }] }
    const groupAtom = atom<EditorGroup>(group)
    const { result } = renderHook(useApplyFavoriteGroup, { wrapper: createStoreWrapper(store) })
    act(() => result.current(groupAtom, favorite, 'append'))
    expect(store.get(groupAtom)).toEqual(group)
    expect(toaster.show).toHaveBeenCalledWith(expect.objectContaining({ intent: 'danger' }))
  })

  it('avoids other group names but can reuse the target name when overwriting', () => {
    const store = createStore()
    const target = { id: 'g', name: 'A (3)', opers: [] }
    store.set(editorAtoms.groups, [{ id: 'a', name: 'A', opers: [] }, { id: 'b', name: 'A (2)', opers: [] }, target])
    const groupAtom = store.get(editorAtoms.groupAtoms)[2]
    const { result } = renderHook(useApplyFavoriteGroup, { wrapper: createStoreWrapper(store) })
    act(() => result.current(groupAtom, { name: 'A', opers: [{ name: '芬', skill: 1 }] }, 'overwrite'))
    expect(store.get(groupAtom)).toEqual({ ...target, opers: [{ id: expect.any(String), name: '芬', skill: 1 }] })
  })

  it('appends favorite operators and adopts the favorite group name', () => {
    const store = createStore()
    const group: EditorGroup = {
      id: 'group-1',
      name: 'Existing squad',
      opers: [{ id: 'existing-operator', name: 'Existing operator' }],
    }
    const groupAtom = atom(group)
    const { result } = renderHook(useApplyFavoriteGroup, { wrapper: createStoreWrapper(store) })

    act(() => result.current(groupAtom, favorite, 'append'))

    expect(store.get(groupAtom).name).toBe('Favorite squad')
    expect(store.get(groupAtom).opers.map(({ name }) => name)).toEqual(['Existing operator', 'Favorite operator'])
  })

  it('overwrites an empty target in determine mode and rejects a populated target', () => {
    const store = createStore()
    const groupAtom = atom<EditorGroup>({ id: 'group', name: '', opers: [] })
    const { result } = renderHook(useApplyFavoriteGroup, { wrapper: createStoreWrapper(store) })

    act(() => result.current(groupAtom, favorite, 'determine'))
    const populated = store.get(groupAtom)
    expect(populated).toMatchObject(favorite)

    const replacement = { name: 'Other squad', opers: [{ name: '芬' }] }
    expect(() => result.current(groupAtom, replacement, 'determine')).toThrow(FavoriteGroupOperatorsConflictError)
    expect(store.get(groupAtom)).toEqual(populated)
  })

  it('does nothing when the favorite has no operators', () => {
    const store = createStore()
    const group: EditorGroup = { id: 'group-1', name: 'Existing squad', opers: [] }
    const groupAtom = atom(group)
    const { result } = renderHook(useApplyFavoriteGroup, { wrapper: createStoreWrapper(store) })

    act(() => result.current(groupAtom, { name: 'Empty favorite', opers: [] }, 'overwrite'))

    expect(store.get(groupAtom)).toEqual(group)
  })
})
