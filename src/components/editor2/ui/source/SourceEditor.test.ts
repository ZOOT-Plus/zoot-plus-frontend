import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { i18n } from '../../../../i18n/i18n'
import { editorAtoms } from '../../core/editor-state'
import { SourceEditorButton, SourceEditorForRecovery } from './SourceEditor'

afterEach(cleanup)

it('keeps pending source edits when replacing the sync delay', () => {
  const store = getDefaultStore()
  store.set(editorAtoms.config, { sourceEditorSyncTimeout: 60000 })
  store.set(editorAtoms.sourceEditorIsOpen, true)
  render(createElement(SourceEditorButton))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '{"stage_name":"1-7"}' } })
  fireEvent.click(screen.getByText(i18n.components.editor2.SourceEditor.auto_sync))
  const input = screen.getByDisplayValue('60000')
  fireEvent.change(input, { target: { value: '' } })
  fireEvent.change(input, { target: { value: '10' } })
  expect(store.get(editorAtoms.config).sourceEditorSyncTimeout).toBe(60000)
  fireEvent.blur(input)
  expect(store.get(editorAtoms.config).sourceEditorSyncTimeout).toBe(10)
  expect(store.get(editorAtoms.operation).stageName).toBe('1-7')

  fireEvent.change(input, { target: { value: '0' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(store.get(editorAtoms.config).sourceEditorSyncTimeout).toBe(0)
})

it('validates the latest recovery edit immediately on submit instead of ignoring the click', () => {
  const onRecover = vi.fn()
  render(createElement(SourceEditorForRecovery, { input: '{', onRecover }))
  const input = screen.getByRole('textbox')
  const submit = screen.getByText(i18n.components.editor2.SourceEditor.submit)
  fireEvent.change(input, { target: { value: '{"stage_name":"1-7"}' } })
  fireEvent.click(submit)
  expect(onRecover).toHaveBeenCalledOnce()
  expect(onRecover).toHaveBeenCalledWith(expect.objectContaining({ stage_name: '1-7' }))
})
