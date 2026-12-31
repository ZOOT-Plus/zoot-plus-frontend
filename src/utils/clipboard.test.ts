import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { SourceEditorToolbar } from 'components/editor/source/SourceEditorHeader'
import { CopyShortCodeButton } from 'components/viewer/CopyShortCodeButton'
import { i18n } from '../i18n/i18n'
import { toShortCode } from '../models/shortCode'
import { copyShortCode } from '../services/operation'

const toaster = vi.hoisted(() => ({ show: vi.fn() }))
vi.mock('components/Toaster', () => ({ AppToaster: toaster }))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

const target = { type: 'operation', id: 42 } as const

it('only reports a copied short code after the write completes', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  const copying = copyShortCode(target)
  expect(write).toHaveBeenCalledExactlyOnceWith(toShortCode(target))
  expect(toaster.show).not.toHaveBeenCalled()
  await copying
  expect(toaster.show).toHaveBeenCalledExactlyOnceWith({
    intent: 'success',
    message: i18n.services.operation.shortcode_copied,
  })
})

it('handles a rejected short code write without reporting success', async () => {
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
  await copyShortCode(target)
  expect(toaster.show).toHaveBeenCalledExactlyOnceWith({
    intent: 'danger',
    message: i18n.services.operation.shortcode_copy_failed({ error: 'denied' }),
  })
})

const copy = i18n.components.viewer.CopyShortCodeButton

it('shows inline feedback only after copying and restarts the timeout on another copy', async () => {
  vi.useFakeTimers()
  let finish!: () => void
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  write.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)))
  render(createElement(CopyShortCodeButton, target))
  const button = screen.getByRole('button', { name: copy.copy_secret_code })
  fireEvent.click(button)
  fireEvent.click(button)
  expect(write).toHaveBeenCalledExactlyOnceWith(toShortCode(target))
  expect(button.dataset.intent).toBe('primary')

  await act(async () => finish())
  expect(screen.getByRole('button', { name: copy.copied })).toBe(button)
  expect(button.dataset.intent).toBe('success')
  await act(() => vi.advanceTimersByTime(1000))
  await act(async () => {
    fireEvent.click(button)
  })
  expect(write).toHaveBeenCalledTimes(2)
  await act(() => vi.advanceTimersByTime(1000))
  expect(button.dataset.intent).toBe('success')
  await act(() => vi.advanceTimersByTime(1000))
  expect(screen.getByRole('button', { name: copy.copy_secret_code })).toBe(button)
  expect(button.dataset.intent).toBe('primary')
  expect(toaster.show).not.toHaveBeenCalled()
})

it('clears previous success and keeps the error toast if copying a job set fails', async () => {
  const set = { type: 'operation-set', id: 42 } as const
  const write = vi
    .spyOn(navigator.clipboard, 'writeText')
    .mockResolvedValueOnce()
    .mockRejectedValue(new Error('denied'))
  render(createElement(CopyShortCodeButton, set))
  const button = screen.getByRole('button')
  fireEvent.click(button)
  await screen.findByRole('button', { name: copy.copied })
  expect(write).toHaveBeenCalledExactlyOnceWith(toShortCode(set))
  fireEvent.click(button)
  await screen.findByRole('button', { name: copy.copy_secret_code })
  expect(button.dataset.intent).toBe('primary')
  expect(toaster.show).toHaveBeenCalledExactlyOnceWith({
    intent: 'danger',
    message: i18n.services.operation.shortcode_copy_failed({ error: 'denied' }),
  })
})

const labels = i18n.components.editor.source.SourceEditorHeader

it.each([
  { intent: 'success', message: labels.json_copied },
  { intent: 'danger', message: labels.json_copy_failed({ error: 'denied' }) },
])('shows the JSON copy $intent toast only after the write settles', async (toast) => {
  const write = vi.spyOn(navigator.clipboard, 'writeText')
  if (toast.intent === 'danger') write.mockRejectedValue(new Error('denied'))
  else write.mockResolvedValue()

  render(createElement(SourceEditorToolbar, { text: '{}', onChange: vi.fn() }))
  fireEvent.click(screen.getByText(labels.export))
  fireEvent.click(await screen.findByText(labels.copy))
  expect(write).toHaveBeenCalledExactlyOnceWith('{}')
  expect(toaster.show).not.toHaveBeenCalled()
  await waitFor(() => expect(toaster.show).toHaveBeenCalledExactlyOnceWith(toast))
})
