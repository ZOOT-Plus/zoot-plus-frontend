import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { createElement, createRef } from 'react'
import { useForm } from 'react-hook-form'
import { afterEach, expect, it, vi } from 'vitest'

import { Checkbox, InputGroup, Radio, RadioGroup, TextArea } from './Forms'
import { InfoTip } from './Popover'

afterEach(cleanup)

it('forwards form refs to editable nodes and shrinks an auto-resizing textarea after a reset', async () => {
  const { result } = renderHook(() => useForm<{ title: string; doc: string }>())
  const { register, setFocus } = result.current
  const ref = createRef<HTMLTextAreaElement>()
  render(createElement(InputGroup, { ...register('title'), rightElement: 'suffix' }))
  const area = (value: string) =>
    createElement(TextArea, { ...register('doc'), inputRef: ref, autoResize: true, value })
  const { rerender } = render(area(''))
  setFocus('title')
  await waitFor(() => expect(document.activeElement).toBe(document.querySelector('input')))
  setFocus('doc')
  await waitFor(() => expect(document.activeElement).toBe(ref.current))
  Object.defineProperty(ref.current, 'scrollHeight', { get: () => (ref.current?.value ? 88 : 40) })
  rerender(area('多行内容'))
  expect(ref.current?.style.height).toBe('88px')
  rerender(area(''))
  expect(ref.current?.style.height).toBe('40px')
})

it('uses one native radio group and reports the selected input, not a parent', () => {
  const changes: string[] = []
  render(
    createElement(
      RadioGroup,
      {
        selectedValue: 'public',
        onChange: (event) => changes.push(event.currentTarget.value),
      },
      ['public', 'private'].map((value) => createElement(Radio, { key: value, value, label: value })),
    ),
  )
  const [first, second] = screen.getAllByRole<HTMLInputElement>('radio')
  expect(first.name).toBeTruthy()
  expect(second.name).toBe(first.name)
  expect(first.checked).toBe(true)
  fireEvent.click(second)
  expect(changes).toEqual(['private'])
})

it('opens named help without toggling the enclosing field or submitting its form', async () => {
  const submit = vi.fn()
  render(
    createElement(
      'form',
      { onSubmit: submit },
      createElement(Checkbox, {
        label: 'Enable',
        labelAction: createElement(InfoTip, { content: 'Explanation' }),
      }),
    ),
  )
  const help = screen.getByRole('button', { name: 'Help' })
  fireEvent.click(help)
  await screen.findByText('Explanation')
  expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(false)
  expect(submit).not.toHaveBeenCalled()
  fireEvent.keyDown(help, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByText('Explanation')).toBeNull())
})
