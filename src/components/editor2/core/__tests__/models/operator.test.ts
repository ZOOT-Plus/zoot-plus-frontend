import { act, cleanup, renderHook } from '@testing-library/react'
import { createStore, getDefaultStore } from 'jotai'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const toaster = vi.hoisted(() => ({ show: vi.fn() }))

vi.mock('../../../../Toaster', () => ({
  AppToaster: toaster,
}))

import { createStoreWrapper } from '../../../../../../tests/jotai'
import { CopilotDocV1 } from '../../../../../models/copilot.schema'
import { findOperatorById, identityFromInfo } from '../../../../../models/operator'
import { defaultEditorState, editorAtoms } from '../../editor-state'
import { createGroup } from '../../models/group'
import { createOperator, inheritSkillLevelMemory, useOperatorControl, useOperatorDragEnd } from '../../models/operator'

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(cleanup)

describe('inheritSkillLevelMemory', () => {
  it('matches operators by identity within the same formation or group', () => {
    const { operation } = defaultEditorState
    const oper = (id: string, level?: number) => ({
      id,
      name: '能天使',
      ...(level && { skillLevelMemory: { 1: { 2: level } } }),
    })
    const prev = {
      ...operation,
      opers: [oper('a', 10)],
      groups: [
        { id: 'g1', name: 'A', opers: [oper('b', 9)] },
        { id: 'g2', name: 'B', opers: [oper('c')] },
        { id: 'g5', name: 'A', opers: [oper('g', 8)] },
      ],
    }
    const next = {
      ...operation,
      opers: [{ id: 'x', name: '芬' }, oper('d')],
      groups: [
        { id: 'g3', name: 'B', opers: [oper('e')] },
        { id: 'g4', name: 'A', opers: [oper('f')] },
        { id: 'g6', name: 'A', opers: [oper('h')] },
      ],
    }

    const result = inheritSkillLevelMemory(next, prev)
    expect(result.opers).toEqual([{ id: 'x', name: '芬' }, oper('d', 10)])
    expect(result.groups.map(({ opers }) => opers)).toEqual([[oper('e')], [oper('f', 9)], [oper('h', 8)]])
  })
})

it('creates an empty group with a fresh ID and an optional name', () => {
  const group = createGroup()
  const named = createGroup({ name: 'Squad' })
  expect(group).toEqual({ id: expect.any(String), name: '', opers: [] })
  expect(named).toEqual({ id: expect.any(String), name: 'Squad', opers: [] })
  expect(named.id).not.toBe(group.id)
})

describe('createOperator', () => {
  it('preserves supplied requirements and fills in rarity defaults unless disabled', () => {
    const operatorInfo = findOperatorById('char_002_amiya')
    expect(operatorInfo?.rarity).toBe(5)
    const initialValues = {
      ...identityFromInfo(operatorInfo!),
      skill: 2,
      requirements: { level: 50 },
    }

    const operator = createOperator(initialValues)

    expect(operator.id).toEqual(expect.any(String))
    expect(operator).toMatchObject({
      ...initialValues,
      requirements: {
        elite: 2,
        level: 50,
        skillLevel: 7,
        potentiality: 1,
        module: CopilotDocV1.Module.Default,
      },
    })
    expect(createOperator(initialValues, false).requirements).toEqual({ level: 50 })
  })

  it('limits the default skill level by the preset elite level', () => {
    const store = getDefaultStore()
    const config = store.get(editorAtoms.config)
    store.set(editorAtoms.config, { ...config, operatorPreset: { byRarity: { 6: { elite: 1, level: 80 } } } })
    try {
      expect(createOperator({ name: '能天使' }).requirements).toMatchObject({ elite: 1, level: 80, skillLevel: 7 })
    } finally {
      store.set(editorAtoms.config, config)
    }
  })
})

describe('useOperatorControl', () => {
  it('adds a standalone operator once and warns on duplicate attempts', () => {
    const store = createStore()
    const { result } = renderHook(useOperatorControl, { wrapper: createStoreWrapper(store) })

    act(() => result.current.addOperatorByName('芬'))
    const [added] = store.get(editorAtoms.operators)
    expect(added.name).toBe('芬')
    expect(toaster.show).not.toHaveBeenCalled()

    act(() => result.current.addOperator({ id: 'duplicate', name: '芬' }))
    expect(store.get(editorAtoms.operators)).toEqual([added])
    expect(toaster.show).toHaveBeenCalledWith(expect.objectContaining({ intent: 'danger' }))
  })

  it('allows the same operator in distinct groups, but not twice in one group', () => {
    const store = createStore()
    store.set(
      editorAtoms.groups,
      ['a', 'b'].map((id) => ({ id, name: id, opers: [] })),
    )
    const { result } = renderHook(useOperatorControl, { wrapper: createStoreWrapper(store) })
    const member = { id: 'op', name: '芬', skill: 1 }
    act(() => {
      result.current.addOperatorByName('芬', 'a')
      result.current.addOperator(member, 'b')
      result.current.addOperator({ ...member, id: 'duplicate', skill: 2 }, 'b')
    })
    expect(store.get(editorAtoms.groups).map((g) => g.opers)).toEqual([
      [expect.objectContaining({ name: '芬' })],
      [member],
    ])
    expect(toaster.show).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ intent: 'danger' }))
  })

  it('rejects a duplicate drop before removing the source operator', () => {
    const store = createStore()
    const groups = ['a', 'b'].map((id) => ({ id, name: id, opers: [{ id: id + '1', name: '芬' }] }))
    store.set(editorAtoms.groups, groups)
    const { result } = renderHook(useOperatorDragEnd, { wrapper: createStoreWrapper(store) })
    act(() =>
      result.current({
        activatorEvent: new Event('pointerdown'),
        collisions: null,
        delta: { x: 0, y: 0 },
        active: {
          id: 'a1',
          data: { current: { type: 'operator' } },
          rect: { current: { initial: null, translated: null } },
        },
        over: { id: 'b', data: { current: { type: 'group' } }, disabled: false, rect: new DOMRect() },
      }),
    )
    expect(store.get(editorAtoms.groups)).toEqual(groups)
    expect(toaster.show).toHaveBeenCalledWith(expect.objectContaining({ intent: 'danger' }))
  })
})
