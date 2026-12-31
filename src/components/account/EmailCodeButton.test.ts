import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { i18n } from 'i18n/i18n'
import { LoginPanel } from './LoginPanel'
import { RegisterPanel } from './RegisterPanel'
import { ResetPasswordDialog } from './ResetPasswordDialog'

const api = vi.hoisted(() => ({
  sendRegistrationEmail: vi.fn(),
  sendResetPasswordEmail: vi.fn(),
  resetPassword: vi.fn(),
}))
vi.mock('apis/auth', () => api)
vi.mock('components/Toaster', () => ({ AppToaster: { show: vi.fn() } }))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

const { AuthFormShared: fields, RegisterPanel: register, ResetPasswordDialog: reset } = i18n.components.account
const email = () => screen.getByPlaceholderText('user@example.com')
const change = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } })
const resetDialog = () => h(ResetPasswordDialog, { isOpen: true, onClose: vi.fn() })

it.each([
  { name: reset.get_code, view: resetDialog, send: api.sendResetPasswordEmail },
  {
    name: register.send_verification_code,
    view: () => h(RegisterPanel, { onComplete: vi.fn() }),
    send: api.sendRegistrationEmail,
  },
])('validates only the current email before allowing $name', async ({ name, view, send }) => {
  render(view())
  const button = screen.getByRole<HTMLButtonElement>('button', { name })
  expect(button.disabled).toBe(true)
  for (const value of ['broken', 'a@b', 'a@@example.com', 'a @example.com', 'a@example..com']) {
    change(email(), value)
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
  }
  expect(send).not.toHaveBeenCalled()
  await screen.findByText(fields.email_invalid)
  expect(screen.queryByText(fields.password_required)).toBeNull()
  expect(screen.queryByText(reset.code_required)).toBeNull()

  const address = 'a.b+test@sub.example.com'
  change(email(), address)
  await waitFor(() => expect(button.disabled).toBe(false))
  let finish!: () => void
  send.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)))
  fireEvent.click(button)
  expect(button.disabled).toBe(true)
  fireEvent.click(button)
  expect(send).toHaveBeenCalledExactlyOnceWith({ email: address })
  await act(async () => finish())
  expect(screen.queryByText(fields.password_required)).toBeNull()
  expect(screen.queryByText(reset.code_required)).toBeNull()
  if (send === api.sendRegistrationEmail) {
    expect(button.textContent).toBe(register.retry_seconds({ seconds: 60 }))
    expect(button.disabled).toBe(true)
  } else {
    expect(button.textContent).toBe(reset.resend)
    expect(button.disabled).toBe(false)
  }
})

it('keeps the same email checks before and after a failed reset submission', async () => {
  render(resetDialog())
  const button = screen.getByRole<HTMLButtonElement>('button', { name: reset.get_code })
  change(email(), 'a@b')
  expect(button.disabled).toBe(true)
  change(email(), '')
  await screen.findByText(fields.email_required)
  fireEvent.click(screen.getByRole('button', { name: reset.save }))
  await screen.findByText(reset.code_required)
  expect(api.resetPassword).not.toHaveBeenCalled()
  change(email(), 'a@b')
  expect(button.disabled).toBe(true)
  change(email(), 'user@example.com')
  await waitFor(() => expect(button.disabled).toBe(false))
  change(email(), '')
  expect(button.disabled).toBe(true)
})

it('keeps reset labels inside the nested dialog and discards secrets on close', async () => {
  render(h(LoginPanel, { onComplete: vi.fn(), onNavigateRegisterPanel: vi.fn() }))
  const forgot = screen.getByRole('button', { name: i18n.components.account.LoginPanel.forgot_password })
  fireEvent.click(forgot)
  const dialog = await screen.findByRole('dialog')
  const password = dialog.querySelector<HTMLInputElement>('input[name=password]')!
  expect(password.labels).toHaveLength(1)
  expect(password.autocomplete).toBe('new-password')
  change(password, 'temporary input')
  fireEvent.keyDown(dialog, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(forgot)
  const reopened = await screen.findByRole('dialog')
  expect(reopened.querySelector<HTMLInputElement>('input[name=password]')?.value).toBe('')
})
