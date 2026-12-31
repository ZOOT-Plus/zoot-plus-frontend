import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { EditorToolbar } from './EditorToolbar'

afterEach(cleanup)

it('blocks duplicate submits only while publishing, not during error feedback', async () => {
  let finish!: (result: boolean) => void
  const onSubmit = vi.fn(
    () =>
      new Promise<boolean>((resolve) => {
        finish = resolve
      }),
  )
  render(createElement(EditorToolbar, { submitAction: 'Publish test', onSubmit }))
  const submit = screen.getByRole('button', { name: 'Publish test' })
  fireEvent.click(submit)
  fireEvent.click(submit)
  expect(onSubmit).toHaveBeenCalledTimes(1)
  finish(false)
  await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false))
  fireEvent.click(submit)
  expect(onSubmit).toHaveBeenCalledTimes(2)
  finish(true)
  await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false))
})
