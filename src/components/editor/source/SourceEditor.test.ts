import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement as h } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { afterEach, expect, it, vi } from 'vitest'

import type { CopilotDocV1 } from '../../../models/copilot.schema'
import { SourceEditorButton } from './SourceEditorButton'

afterEach(cleanup)

function Editor() {
  const form = useForm<CopilotDocV1.Operation>({ defaultValues: { doc: { title: 'Original' } } })
  return h(
    'div',
    null,
    h('output', null, useWatch({ control: form.control, name: 'doc.title' })),
    h(SourceEditorButton, { form, triggerValidation: vi.fn() }),
  )
}

function openSource() {
  render(h(Editor))
  fireEvent.click(screen.getByRole('button', { name: 'Edit JSON' }))
  return screen.getByRole('textbox')
}

it('applies the last edit even when Escape closes the drawer without blur', async () => {
  const input = openSource()
  fireEvent.change(input, { target: { value: '{"doc":{"title":"Updated"}}' } })
  fireEvent.keyDown(input, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByRole('status').textContent).toBe('Updated')
})

it('validates while typing and keeps the last usable form for invalid input', async () => {
  const input = openSource()
  fireEvent.change(input, { target: { value: '{"doc":{"title":"Updated"}}' } })
  await screen.findByText('Updated', { selector: 'output' })
  fireEvent.change(input, { target: { value: '{' } })
  await screen.findByText(/Syntax error/)
  fireEvent.blur(input)
  expect(screen.getByText('Updated', { selector: 'output' })).toBeTruthy()
})

it.each([
  null,
  [],
  { stage_name: {} },
  { opers: [null] },
  { groups: [{ name: 'Team', opers: [null] }] },
  { actions: [{ type: 'Deploy', name: {} }] },
  { actions: [{ type: 'Deploy', cooling: {} }] },
  { actions: [{ type: 'Deploy', costChanges: {} }] },
  { actions: [{ type: 'MoveCamera', distance: 1 }] },
])('rejects malformed rows before resetting the form: %j', async (fields) => {
  const input = openSource()
  fireEvent.change(input, { target: { value: JSON.stringify(fields) } })
  fireEvent.blur(input)
  expect(await screen.findByText(/Structure error/)).toBeTruthy()
  expect(screen.getByText('Original', { selector: 'output' })).toBeTruthy()
})

it('accepts incomplete drafts and leaves semantic validation to the form', () => {
  const input = openSource()
  const draft = { doc: { title: 'Draft' }, actions: [{ type: 'Deploy', location: [1, null] }] }
  fireEvent.change(input, { target: { value: JSON.stringify(draft) } })
  fireEvent.blur(input)
  expect(screen.getByText('Draft', { selector: 'output' })).toBeTruthy()
})

it('keeps incomplete JSON until the user explicitly discards it', async () => {
  const input = openSource()
  fireEvent.change(input, { target: { value: '{"doc":' } })
  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
  expect(await screen.findByDisplayValue('{"doc":')).toBe(input)
  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.click(await screen.findByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByRole('status').textContent).toBe('Original')
})
