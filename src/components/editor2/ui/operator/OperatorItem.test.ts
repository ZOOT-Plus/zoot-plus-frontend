import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createStore, getDefaultStore, useAtom } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it } from 'vitest'

import { createStoreWrapper } from '../../../../../tests/jotai'
import { i18n, translationsAtom } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { editorAtoms } from '../../core/editor-state'
import { OperatorItem } from './OperatorItem'

afterEach(cleanup)

const labels = i18n.components.editor2.OperatorItem

function TestOperator() {
  const [[operator], setOperators] = useAtom(editorAtoms.operators)
  return createElement(OperatorItem, { operator, onChange: (next) => setOperators([next]) })
}

function renderOperator(requirements: CopilotDocV1.Requirements) {
  const store = createStore()
  store.set(translationsAtom, getDefaultStore().get(translationsAtom))
  store.set(editorAtoms.operators, [{ id: 'op', name: '能天使', skill: 1, requirements }])
  render(createElement(TestOperator), { wrapper: createStoreWrapper(store) })
  return () => store.get(editorAtoms.operators)[0]
}

const clickElite = (level: number) => fireEvent.click(screen.getByTitle(labels.elite({ level })))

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

it('does not raise a level that was set manually at a lower elite level', () => {
  const getOperator = renderOperator({ elite: 2, level: 60, skillLevel: 10 })

  clickElite(2)
  const skill = screen.getByTitle(labels.selected_skill({ skill: i18n.models.operator.skill_number({ count: 1 }) }))
  fireEvent.change(skill, { target: { value: '75' } })
  expect(getOperator().requirements).toMatchObject({ elite: 1, skillLevel: 5 })
  clickElite(1)
  clickElite(0)
  expect(getOperator().requirements).toMatchObject({ elite: 2, skillLevel: 5 })
})

it('limits the level of a newly selected skill by the elite level', () => {
  const getOperator = renderOperator({ elite: 1, level: 60, skillLevel: 7 })

  fireEvent.click(screen.getByTitle(i18n.models.operator.skill_number({ count: 2 })))
  expect(getOperator()).toMatchObject({ skill: 2, requirements: { elite: 1, skillLevel: 7 } })
})
