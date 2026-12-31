import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it } from 'vitest'

import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { getSkillUsageAltTitle } from '../../../../models/operator'
import { editorAtoms, historyAtom } from '../../core/editor-state'
import { toMaaOperation } from '../../core/reconciliation'
import { ActionItem } from './ActionItem'

afterEach(cleanup)

it('omits a cleared skill count and keeps the next number separate from the default', async () => {
  const store = getDefaultStore()
  const skillUsage = CopilotDocV1.SkillUsageType.ReadyToUseTimes
  store.set(editorAtoms.actions, [
    { id: 'skill', type: CopilotDocV1.Type.SkillUsage, name: '芬', skillUsage, skillTimes: 3 },
  ])
  const [actionAtom] = store.get(editorAtoms.actionAtoms)
  render(createElement(ActionItem, { actionAtom }))
  fireEvent.click(screen.getByText(getSkillUsageAltTitle(skillUsage, 3)))
  const input = await screen.findByDisplayValue('3')
  fireEvent.change(input, { target: { value: '' } })
  expect(toMaaOperation(store.get(editorAtoms.operation)).actions[0]).not.toHaveProperty('skill_times')
  expect(screen.getByPlaceholderText('1')).toBe(input)
  fireEvent.change(input, { target: { value: '2' } })
  expect(toMaaOperation(store.get(editorAtoms.operation)).actions[0].skill_times).toBe(2)
})

it('edits a grid point per axis and a pixel rectangle as a single undo group', () => {
  const store = getDefaultStore()
  store.set(editorAtoms.reset)
  store.set(editorAtoms.actions, [{ type: CopilotDocV1.Type.Click, id: 'click' }])
  const [actionAtom] = store.get(editorAtoms.actionAtoms)
  render(createElement(ActionItem, { actionAtom }))
  const inputs = screen.getAllByRole('spinbutton')
  const fill = (i: number, value: string) => fireEvent.change(inputs[i], { target: { value } })
  fill(0, '0')
  fill(1, '2')
  expect(store.get(actionAtom)).toMatchObject({ location: [0, 2] })
  expect(store.get(historyAtom).index).toBe(2)
  fill(1, '')
  fill(0, '')
  const before = store.get(historyAtom).index
  ;['1', '2', '3', '4'].forEach((v, i) => fill(i + 2, v))
  expect(store.get(historyAtom).index).toBe(before + 1)
  expect(toMaaOperation(store.get(editorAtoms.operation)).actions[0]).toEqual({ type: 'Click', rect: [1, 2, 3, 4] })
})
