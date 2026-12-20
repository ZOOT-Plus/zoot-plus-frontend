import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { afterEach, describe, expect, it } from 'vitest'

import { createElement } from 'react'
import { i18n } from '../../../../i18n/i18n'
import { HISTORY_LIMIT_MIN, editorAtoms } from '../../core/editor-state'
import { Settings } from './Settings'

afterEach(cleanup)

const openSettings = (historyLimit: number) => {
  const store = getDefaultStore()
  store.set(editorAtoms.config, { historyLimit })
  render(createElement(Settings, {}))
  fireEvent.click(screen.getByRole('button', { name: i18n.components.editor2.Settings.title }))
  return { store, input: screen.getByDisplayValue(String(historyLimit)) as HTMLInputElement }
}

// Blueprint Dialog 的关闭按钮用的是它自带的英文文案，没有接进项目 i18n
const closeSettings = () => fireEvent.click(screen.getByRole('button', { name: 'Close' }))

describe('history limit input', () => {
  it.each([
    { inputs: ['1', '15'], expected: 15 },
    { inputs: ['1'], expected: HISTORY_LIMIT_MIN },
    { inputs: [''], expected: 20 },
  ])('keeps $inputs local until blur commits $expected', ({ inputs, expected }) => {
    const { store, input } = openSettings(20)
    for (const value of inputs) {
      fireEvent.change(input, { target: { value } })
      expect(input.value).toBe(value)
      expect(store.get(editorAtoms.config).historyLimit).toBe(20)
    }

    fireEvent.blur(input)
    expect(input.value).toBe(String(expected))
    expect(store.get(editorAtoms.config).historyLimit).toBe(expected)
  })

  it('commits the drafted value when the dialog closes without a blur', () => {
    const { store, input } = openSettings(20)

    fireEvent.change(input, { target: { value: '1' } })
    closeSettings()

    expect(store.get(editorAtoms.config).historyLimit).toBe(HISTORY_LIMIT_MIN)
  })
})
