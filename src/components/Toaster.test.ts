import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { AppToaster, Toaster } from './Toaster'

afterEach(cleanup)

it('runs a toast action once and dismisses only its own notification', async () => {
  const onClick = vi.fn()
  render(createElement(Toaster))
  act(() => {
    AppToaster.show({ message: 'Retry later', intent: 'danger' })
    AppToaster.show({ message: 'Saved', action: { text: 'View', onClick } })
  })
  fireEvent.click(await screen.findByRole('button', { name: 'View' }))
  expect(onClick).toHaveBeenCalledOnce()
  await waitFor(() => expect(screen.queryByText('Saved')).toBeNull())
  const alert = screen.getByRole('alertdialog', { hidden: true })
  expect(within(alert).getByText('Retry later')).toBeTruthy()
})
