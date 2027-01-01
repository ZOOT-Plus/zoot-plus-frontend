import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { copyWithManualFallback, ManualCopyDialog, showManualCopy } from 'components/ManualCopyDialog'
import { SourceEditorToolbar } from 'components/editor/source/SourceEditorHeader'
import { CopyShortCodeButton } from 'components/viewer/CopyShortCodeButton'
import { i18n } from '../i18n/i18n'
import { toShortCode } from '../models/shortCode'
import { copyShortCode } from '../services/operation'
import { writeTextToClipboard } from './clipboard'

const toaster = vi.hoisted(() => ({ show: vi.fn() }))
vi.mock('components/Toaster', () => ({ AppToaster: toaster }))

afterEach(() => {
  cleanup()
  showManualCopy(null)
  Reflect.deleteProperty(document, 'execCommand')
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

// happy-dom implements the modern Clipboard API but not execCommand.
function legacyCopy(impl: () => boolean) {
  const copy = vi.fn(impl)
  Object.defineProperty(document, 'execCommand', { value: copy, configurable: true })
  return copy
}

it('selects the entire readonly in-viewport value and restores focus when the Clipboard API is missing', async () => {
  vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard)
  const original = render(createElement('button', {}, 'Copy button')).getByRole('button')
  original.focus()
  const copy = legacyCopy(() => {
    const field = document.activeElement as HTMLTextAreaElement
    expect(field.tagName).toBe('TEXTAREA')
    expect(field.readOnly).toBe(true)
    expect(field.selectionStart).toBe(0)
    expect(field.selectionEnd).toBe(field.value.length)
    expect(field.value).toBe('script\ncontents')
    expect(field.style.top).toBe('0px')
    expect(field.style.left).toBe('0px')
    return true
  })

  await expect(writeTextToClipboard('script\ncontents')).resolves.toBe('legacy')
  expect(copy).toHaveBeenCalledExactlyOnceWith('copy')
  expect(document.querySelector('textarea')).toBeNull()
  expect(document.activeElement).toBe(original)
})

it('falls back on a rejected modern write and never reports legacy success as verified', async () => {
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
  const copy = legacyCopy(() => true)
  render(createElement(ManualCopyDialog))
  await act(async () => {
    expect(await copyShortCode(target)).toBe(false)
  })

  expect(copy).toHaveBeenCalledExactlyOnceWith('copy')
  expect(toaster.show).not.toHaveBeenCalled()
  const labels = i18n.common.manual_copy
  const content = await screen.findByRole('textbox', { name: labels.content })
  expect((content as HTMLTextAreaElement).value).toBe(toShortCode(target))
  fireEvent.focus(content)
  expect((content as HTMLTextAreaElement).selectionEnd).toBe(toShortCode(target).length)
})

it.each([true, false])(
  'offers manual copying for operation sets in legacy browsers (execCommand: %s)',
  async (success) => {
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard)
    const copy = legacyCopy(() => success)
    const set = { type: 'operation-set', id: 77 } as const
    render(createElement('div', {}, createElement(CopyShortCodeButton, set), createElement(ManualCopyDialog)))
    fireEvent.click(screen.getByRole('button', { name: i18n.components.viewer.CopyShortCodeButton.copy_secret_code }))
    const labels = i18n.common.manual_copy
    const content = await screen.findByRole('textbox', { name: labels.content })
    expect((content as HTMLTextAreaElement).value).toBe(toShortCode(set))
    expect(copy).toHaveBeenCalledExactlyOnceWith('copy')
    expect(screen.queryByRole('button', { name: i18n.components.viewer.CopyShortCodeButton.copied })).toBeNull()
    expect(toaster.show.mock.calls.every(([toast]) => toast.intent !== 'success')).toBe(true)
  },
)

it('removes the transient textarea and restores focus even if execCommand throws', async () => {
  vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard)
  const original = render(createElement('button', {}, 'Copy button')).getByRole('button')
  original.focus()
  legacyCopy(() => {
    throw new Error('not supported')
  })

  await expect(writeTextToClipboard('secret')).rejects.toThrow('not supported')
  expect(document.querySelector('textarea')).toBeNull()
  expect(document.activeElement).toBe(original)
})

it('keeps the latest clipboard contents when a previous write is slow', async () => {
  let finishOld!: () => void
  const pending = new Promise<void>((resolve) => (finishOld = resolve))
  let clipboard = ''
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(async (text) => {
    if (text === toShortCode(target)) await pending
    clipboard = text
  })

  const old = copyShortCode(target)
  const skipped = copyShortCode({ type: 'operation', id: 99 })
  const latest = copyWithManualFallback('{}', vi.fn())
  finishOld()
  expect(await Promise.all([old, skipped, latest])).toEqual([false, false, true])
  expect(clipboard).toBe('{}')
  expect(write.mock.calls).toEqual([[toShortCode(target)], ['{}']])
  expect(toaster.show).not.toHaveBeenCalled()
})

it('ignores a late rejected copy and only offers manual copying for the latest request', async () => {
  let rejectOld!: (error: Error) => void
  const write = vi.spyOn(navigator.clipboard, 'writeText')
  write.mockReturnValueOnce(new Promise<void>((_, reject) => (rejectOld = reject)))
  write.mockRejectedValueOnce(new Error('new copy denied'))
  const legacy = legacyCopy(() => true)
  const second = { type: 'operation-set', id: 77 } as const
  render(createElement(ManualCopyDialog))

  await act(async () => {
    const old = copyShortCode(target)
    const latest = copyShortCode(second)
    rejectOld(new Error('old copy denied'))
    expect(await old).toBe(false)
    expect(await latest).toBe(false)
  })
  const labels = i18n.common.manual_copy
  const field = await screen.findByRole('textbox', { name: labels.content })
  expect(legacy).toHaveBeenCalledExactlyOnceWith('copy')
  expect((field as HTMLTextAreaElement).value).toBe(toShortCode(second))
  expect(toaster.show).not.toHaveBeenCalled()
})

it('a newer JSON copy supersedes any in-flight short-code fallback', async () => {
  let rejectOld!: (error: Error) => void
  const write = vi.spyOn(navigator.clipboard, 'writeText')
  write.mockReturnValueOnce(new Promise<void>((_, reject) => (rejectOld = reject)))
  write.mockResolvedValueOnce()
  const legacy = legacyCopy(() => true)
  const onError = vi.fn()
  render(createElement(ManualCopyDialog))

  const old = copyShortCode(target)
  await act(async () => {
    const latest = copyWithManualFallback('{}', onError)
    rejectOld(new Error('old copy denied'))
    expect(await old).toBe(false)
    expect(await latest).toBe(true)
  })
  expect(legacy).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog', { name: i18n.common.manual_copy.title })).toBeNull()
  expect(onError).not.toHaveBeenCalled()
  expect(toaster.show).not.toHaveBeenCalled()
})
