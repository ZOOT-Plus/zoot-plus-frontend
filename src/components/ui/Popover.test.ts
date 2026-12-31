import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { Checkbox } from './Forms'
import { InfoTip } from './Popover'

afterEach(cleanup)

it('opens named help without toggling the enclosing field or submitting its form', async () => {
  const submit = vi.fn()
  render(
    h(
      'form',
      { onSubmit: submit },
      h(Checkbox, {
        label: 'Enable',
        labelAction: h(InfoTip, { content: 'Explanation' }),
      }),
    ),
  )
  const help = screen.getByRole('button', { name: 'Help' })
  fireEvent.click(help)
  expect(await screen.findByText('Explanation')).toBeTruthy()
  expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(false)
  expect(submit).not.toHaveBeenCalled()
  fireEvent.keyDown(help, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByText('Explanation')).toBeNull())
})
