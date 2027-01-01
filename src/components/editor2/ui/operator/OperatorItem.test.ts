import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { createStore, getDefaultStore, useAtom } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it } from 'vitest'

import { createStoreWrapper } from '../../../../../tests/jotai'
import { i18n, translationsAtom } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { defaultEditorState, editorAtoms, historyAtom } from '../../core/editor-state'
import { useHistoryControls } from '../../core/history'
import { toMaaOperation } from '../../core/reconciliation'
import { ParsedOperation, operationForParsing } from '../../core/schema'
import { type SourceEditorSubmitter, useSourceEditorSync } from '../../core/source'
import { OperatorItem } from './OperatorItem'

afterEach(cleanup)

const labels = i18n.components.editor2.OperatorItem

function TestOperator() {
  const [[operator], setOperators] = useAtom(editorAtoms.operators)
  return createElement(OperatorItem, { key: operator.id, operator, onChange: (next) => setOperators([next]) })
}

function renderEditor(requirements: CopilotDocV1.Requirements) {
  const store = createStore()
  const wrapper = createStoreWrapper(store)
  store.set(translationsAtom, getDefaultStore().get(translationsAtom))
  store.set(editorAtoms.operators, [{ id: 'op', name: '能天使', skill: 1, requirements }])
  render(createElement(TestOperator), { wrapper })

  return {
    wrapper,
    getOperator: () => store.get(editorAtoms.operators)[0],
    submitSource: (edit: (source: ParsedOperation) => void) => {
      const source = toMaaOperation(store.get(editorAtoms.operation))
      edit(source)
      const submit: SourceEditorSubmitter['submit'] = (onSubmit) => {
        onSubmit(operationForParsing.parse(source))
        return true
      }
      const { result, unmount } = renderHook(() => useSourceEditorSync({ current: { submit } }, 1000), { wrapper })
      act(() => result.current.requestSync())
      unmount()
    },
  }
}

const renderOperator = (requirements: CopilotDocV1.Requirements) => renderEditor(requirements).getOperator

function renderWithHistory() {
  const { wrapper, getOperator } = renderEditor({ elite: 2, level: 60, skillLevel: 10 })
  const { result } = renderHook(() => useHistoryControls(historyAtom), { wrapper })
  return { getOperator, undo: () => act(() => result.current.undo()) }
}

const clickElite = (level: number) => fireEvent.click(screen.getByTitle(labels.elite({ level })))
const skillTitle = (count: number) => i18n.models.operator.skill_number({ count })
const getSelectedSkill = (count = 1) => screen.getByTitle(labels.selected_skill({ skill: skillTitle(count) }))
const typeSkillLevel = (level: number) =>
  fireEvent.change(getSelectedSkill(), { target: { value: getSelectedSkill().getAttribute('value') + String(level) } })

it('lowers the skill level with the elite level and restores it when cycling back', () => {
  const getOperator = renderOperator({ elite: 2, level: 60, skillLevel: 10 })

  clickElite(2)
  expect(getOperator().requirements).toMatchObject({ elite: 1, skillLevel: 7 })
  clickElite(1)
  expect(getOperator().requirements).toMatchObject({ elite: 0, skillLevel: 4 })
  clickElite(0)
  expect(getOperator().requirements).toMatchObject({ elite: 2, skillLevel: 10 })
})

it('keeps a skill level that is still available after the elite level changes', () => {
  const getOperator = renderOperator({ elite: 2, level: 60, skillLevel: 3 })

  clickElite(2)
  clickElite(1)
  clickElite(0)
  expect(getOperator().requirements).toMatchObject({ elite: 2, skillLevel: 3 })
})

it('keeps the elite 2 skill level when the level is edited at a lower elite level', () => {
  const getOperator = renderOperator({ elite: 2, level: 60, skillLevel: 10 })

  clickElite(2)
  typeSkillLevel(5)
  expect(getOperator().requirements).toMatchObject({ elite: 1, skillLevel: 5 })
  clickElite(1)
  expect(getOperator().requirements).toMatchObject({ elite: 0, skillLevel: 4 })
  clickElite(0)
  expect(getOperator().requirements).toMatchObject({ elite: 2, skillLevel: 10 })
  clickElite(2)
  expect(getOperator().requirements).toMatchObject({ elite: 1, skillLevel: 5 })
})

it('keeps the elite 2 skill level after an edit at a lower elite level is undone', () => {
  const { getOperator, undo } = renderWithHistory()

  clickElite(2)
  typeSkillLevel(5)
  undo()
  expect(getOperator().requirements).toMatchObject({ elite: 1, skillLevel: 7 })
  clickElite(1)
  clickElite(0)
  expect(getOperator().requirements).toMatchObject({ elite: 2, skillLevel: 10 })
})

it('keeps the elite 2 skill level when scrolling at the cap of a lower elite level', () => {
  const getOperator = renderOperator({ elite: 2, level: 60, skillLevel: 10 })

  clickElite(2)
  act(() => getSelectedSkill().focus())
  fireEvent.wheel(getSelectedSkill(), { deltaY: -1 })
  expect(getOperator().requirements).toMatchObject({ elite: 1, skillLevel: 7 })
  clickElite(1)
  clickElite(0)
  expect(getOperator().requirements).toMatchObject({ elite: 2, skillLevel: 10 })
})

it.each([
  ['unchanged', () => {}],
  ['edited', (source: ParsedOperation) => void (source.doc.title = 'edited')],
])('keeps the elite 2 skill level after the JSON source is submitted %s', (_, edit) => {
  const { getOperator, submitSource } = renderEditor({ elite: 2, level: 60, skillLevel: 10 })

  clickElite(2)
  submitSource(edit)
  clickElite(1)
  clickElite(0)
  expect(getOperator().requirements).toMatchObject({ elite: 2, skillLevel: 10 })
})

it('shows an unset skill level after JSON removal until the user sets a new level', () => {
  const { getOperator, submitSource } = renderEditor({ elite: 2, level: 60, skillLevel: 9 })
  clickElite(2)
  submitSource((source) => {
    delete source.opers[0].requirements!.skill_level
  })
  clickElite(1)
  clickElite(0)

  expect(getOperator().requirements?.skillLevel).toBeUndefined()
  expect(getSelectedSkill().getAttribute('value')).toBe('')
  expect(getSelectedSkill().getAttribute('placeholder')).toBe(labels.skill_level_unset)
  expect(getSelectedSkill().getAttribute('aria-valuetext')).toBe(labels.skill_level_unset)
  typeSkillLevel(5)
  expect(getOperator().requirements?.skillLevel).toBe(5)
})

it('starts at level one when scrolling up from an unset skill level', () => {
  const getOperator = renderOperator({ elite: 2, level: 60 })
  act(() => getSelectedSkill().focus())
  fireEvent.wheel(getSelectedSkill(), { deltaY: -1 })
  expect(getOperator().requirements?.skillLevel).toBe(1)
})

it('restores the elite 2 skill level that belongs to the checked out history record', () => {
  const { getOperator, undo } = renderWithHistory()

  clickElite(2)
  typeSkillLevel(5)
  clickElite(1)
  clickElite(0)
  typeSkillLevel(6)
  clickElite(2)
  undo()
  undo()
  undo()
  undo()
  expect(getOperator().requirements).toMatchObject({ elite: 1, skillLevel: 7 })
  clickElite(1)
  clickElite(0)
  expect(getOperator().requirements).toMatchObject({ elite: 2, skillLevel: 10 })
})

it('does not go above a level lowered at elite 2 when the elite level drops again', () => {
  const getOperator = renderOperator({ elite: 2, level: 60, skillLevel: 10 })

  clickElite(2)
  clickElite(1)
  clickElite(0)
  typeSkillLevel(3)
  clickElite(2)
  expect(getOperator().requirements).toMatchObject({ elite: 1, skillLevel: 3 })
})

it('keeps the level of each skill when switching between skills', () => {
  const getOperator = renderOperator({ elite: 2, level: 60, skillLevel: 9 })

  fireEvent.click(screen.getByTitle(skillTitle(2)))
  expect(getOperator()).toMatchObject({ skill: 2, requirements: { skillLevel: 10 } })
  clickElite(2)
  fireEvent.click(screen.getByTitle(skillTitle(1)))
  expect(getOperator()).toMatchObject({ skill: 1, requirements: { elite: 1, skillLevel: 7 } })
  clickElite(1)
  clickElite(0)
  expect(getOperator()).toMatchObject({ skill: 1, requirements: { elite: 2, skillLevel: 9 } })
})

it('does not export the remembered skill levels', () => {
  const getOperator = renderOperator({ elite: 2, level: 60, skillLevel: 10 })

  clickElite(2)
  const { opers } = toMaaOperation({ ...defaultEditorState.operation, opers: [getOperator()] })
  expect(opers[0]).toEqual({ name: '能天使', skill: 1, requirements: { elite: 1, level: 60, skill_level: 7 } })
})

it('limits the level of a newly selected skill by the elite level', () => {
  const getOperator = renderOperator({ elite: 1, level: 60, skillLevel: 3 })

  fireEvent.click(screen.getByTitle(skillTitle(2)))
  expect(getOperator()).toMatchObject({ skill: 2, requirements: { elite: 1, skillLevel: 7 } })
  clickElite(1)
  clickElite(0)
  expect(getOperator()).toMatchObject({ skill: 2, requirements: { elite: 2, skillLevel: 10 } })
})
