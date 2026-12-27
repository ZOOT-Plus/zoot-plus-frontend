import { act, cleanup, renderHook } from '@testing-library/react'
import { createStore } from 'jotai'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createStoreWrapper } from '../../../../../tests/jotai'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { editorAtoms, historyAtom } from '../editor-state'
import { toMaaOperation } from '../reconciliation'
import { operationForParsing } from '../schema'
import { parseSourceText, type SourceEditorSubmitter, useSourceEditorSync } from '../source'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('parseSourceText', () => {
  it('parses valid source without warnings', () => {
    const source = {
      stage_name: 'stage-1',
      doc: { title: 'Example' },
      actions: [{ type: CopilotDocV1.Type.Click, location: [1, 2] }],
    }
    const result = parseSourceText(JSON.stringify(source))

    expect(result.errors).toEqual([])
    expect(result.warnings).toEqual([])
    expect(result.parsed).toMatchObject(source)
  })

  it('distinguishes JSON syntax errors from operation shape errors', () => {
    const syntaxError = parseSourceText('{"actions":[')
    const shapeError = parseSourceText(JSON.stringify({ actions: [{ type: 'UnknownAction' }] }))

    expect(syntaxError.errors).toHaveLength(1)
    expect(syntaxError.warnings).toEqual([])
    expect(shapeError.errors[0]).toMatch(/^actions\.0\.type:/)
    expect(shapeError.warnings).toEqual([])
  })

  it('blocks duplicate group members before replacing the operation from source', () => {
    const opers = [
      { name: '芬', skill: 1 },
      { name: '芬', skill: 2 },
    ]
    const result = parseSourceText(JSON.stringify({ groups: [{ name: 'A', opers }] }))
    expect(result.parsed).toBeUndefined()
    expect(result.errors[0]).toMatch(/^groups\.0\.opers: .*Fang/)
  })

  it('only counts nonempty groups towards MAA formation name conflicts', () => {
    const group = { name: 'A', opers: [{ name: '芬' }] }
    const empty = { name: 'A', opers: [] }
    expect(parseSourceText(JSON.stringify({ groups: [empty, group, empty] })).errors).toEqual([])
    const result = parseSourceText(JSON.stringify({ groups: [group, group] }))
    expect(result.parsed).toBeUndefined()
    expect(result.errors[0]).toMatch(/^groups\.1\.name:/)
    expect(parseSourceText(JSON.stringify({ groups: [group, group] }), 'VIDEO').errors).toEqual([])
  })

  it('allows the same identity in different groups and different roles within one group', () => {
    const opers = [
      { name: 'Mon3tr', role: 'Medic' },
      { name: 'Mon3tr', role: 'Token' },
    ]
    const result = parseSourceText(JSON.stringify({ groups: ['A', 'B'].map((name) => ({ name, opers })) }))
    expect(result.errors).toEqual([])
    expect(result.parsed?.groups).toHaveLength(2)
  })

  it('returns semantically invalid operations with warnings', () => {
    const result = parseSourceText('{}')

    expect(result.parsed).toBeDefined()
    expect(result.errors).toEqual([])
    expect(result.warnings).toEqual(expect.arrayContaining([expect.stringMatching(/^stage_name:/)]))
  })
})

describe('useSourceEditorSync', () => {
  function renderSync() {
    vi.useFakeTimers()
    const store = createStore()
    const parsed = operationForParsing.parse({ stage_name: 'stage-1', doc: { title: 'Synced operation' } })
    const submit = vi.fn<SourceEditorSubmitter['submit']>((onSubmit) => {
      onSubmit(parsed)
      return true
    })
    const workspaceRef = { current: { submit } }
    const hook = renderHook((timeout: number) => useSourceEditorSync(workspaceRef, timeout), {
      wrapper: createStoreWrapper(store),
      initialProps: 100,
    })
    return { store, submit, ...hook }
  }

  it('debounces repeated submissions and records the changed operation once', () => {
    const { store, submit, result } = renderSync()
    act(() => result.current.requestSync())
    expect(result.current.syncState).toBe('pending')
    act(() => void vi.advanceTimersByTime(50))
    act(() => result.current.requestSync())
    act(() => void vi.advanceTimersByTime(50))
    expect(submit).not.toHaveBeenCalled()

    act(() => void vi.advanceTimersByTime(50))
    expect(submit).toHaveBeenCalledOnce()
    expect(result.current.syncState).toBe('idle')
    expect(store.get(editorAtoms.operation).stageName).toBe('stage-1')
    expect(store.get(historyAtom).stack.at(-1)?.action).toBe('edit-json')
  })

  it('keeps editor IDs when closing exported JSON even if reimport would strip an empty role', () => {
    const { store, submit, result } = renderSync()
    store.set(editorAtoms.actions, [{ id: 'skill', type: CopilotDocV1.Type.Skill, name: '芬', role: '' }])
    const operation = store.get(editorAtoms.operation)
    submit.mockImplementationOnce((onSubmit) => {
      onSubmit(operationForParsing.parse(toMaaOperation(operation)))
      return true
    })

    act(() => result.current.requestSync())
    act(() => void vi.advanceTimersByTime(100))

    expect(store.get(editorAtoms.operation)).toBe(operation)
    expect(store.get(historyAtom).index).toBe(0)
  })

  it('reports a rejected submission as failed without changing the operation', () => {
    const { store, submit, result } = renderSync()
    const originalOperation = store.get(editorAtoms.operation)
    submit.mockReturnValueOnce(false)
    act(() => result.current.requestSync())
    act(() => void vi.advanceTimersByTime(100))

    expect(result.current.syncState).toBe('failed')
    expect(store.get(editorAtoms.operation)).toEqual(originalOperation)
    expect(submit).toHaveBeenCalledOnce()
  })

  it('flushes a pending submission when the hook unmounts', () => {
    const { store, submit, result, unmount } = renderSync()
    act(() => result.current.requestSync())
    unmount()

    expect(submit).toHaveBeenCalledOnce()
    expect(store.get(editorAtoms.operation).stageName).toBe('stage-1')
  })

  it('drops a pending submission when auto-sync is turned off before it fires', () => {
    const { store, submit, result, rerender } = renderSync()
    const originalOperation = store.get(editorAtoms.operation)
    act(() => result.current.requestSync())
    expect(result.current.syncState).toBe('pending')

    rerender(0)
    act(() => void vi.advanceTimersByTime(100))

    expect(submit).not.toHaveBeenCalled()
    expect(store.get(editorAtoms.operation)).toEqual(originalOperation)
    expect(result.current.syncState).toBe('idle')
  })
})
