import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement as h, useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { i18n } from 'i18n/i18n'
import { Alert, Collapse, Dialog, Drawer } from './Dialog'
import s from './Dialog.module.css'

afterEach(cleanup)

it('moves focus into a named dialog without preselecting an action, then restores it on close', async () => {
  function Example() {
    const [open, setOpen] = useState(false)
    return h(
      'div',
      null,
      h('button', { onClick: () => setOpen(true) }, 'Show'),
      h(Dialog, { title: 'Settings', isOpen: open, onClose: () => setOpen(false) }),
    )
  }
  render(h(Example))
  const trigger = screen.getByText('Show')
  trigger.focus()
  fireEvent.click(trigger)
  const popup = screen.getByRole('dialog', { name: 'Settings' })
  await waitFor(() => expect(document.activeElement).toBe(popup))
  fireEvent.click(screen.getByRole('button', { name: i18n.common.close }))
  await waitFor(() => expect(document.activeElement).toBe(trigger))
})

it('keeps an inline drawer inside its parent and preserves native mouse buttons for navigation', () => {
  const outer = vi.fn()
  const inner = vi.fn()
  render(
    h(
      Drawer,
      { isOpen: true, size: '90%', onClose: outer },
      h(
        'div',
        { 'data-testid': 'parent' },
        h(Drawer, {
          isOpen: true,
          usePortal: false,
          title: 'Job',
          position: 'bottom',
          size: 320,
          onClose: inner,
          backdropClassName: 'job-scrim',
        }),
      ),
    ),
  )
  const popup = screen.getByRole('dialog', { name: 'Job' })
  expect(screen.getByTestId('parent').contains(popup)).toBe(true)
  expect(popup.parentElement?.closest<HTMLElement>('[role="dialog"]')?.style.width).toBe('90%')
  expect(popup.style.height).toBe('320px')
  fireEvent.mouseDown(document.querySelector('.job-scrim')!, { button: 3 })
  expect(inner.mock.calls[0][0].nativeEvent).toBeInstanceOf(MouseEvent)
  expect(inner.mock.calls[0][0].nativeEvent.button).toBe(3)
  fireEvent.keyDown(popup, { key: 'Escape' })
  expect(inner).toHaveBeenCalledTimes(2)
  expect(outer).not.toHaveBeenCalled()
})

it('requires opt-in for alert dismissal and disables both actions while loading', () => {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  const props = { isOpen: true, onConfirm, onCancel, cancelButtonText: 'Cancel' }
  const { rerender } = render(h(Alert, props, 'Discard?'))
  const popup = screen.getByRole('alertdialog', { name: 'Discard?' })
  const backdrop = document.querySelector('.' + s.backdrop)!
  fireEvent.keyDown(popup, { key: 'Escape' })
  expect(fireEvent.mouseDown(backdrop)).toBe(false)
  expect(onCancel).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('OK'))
  expect(onConfirm).toHaveBeenCalledOnce()

  rerender(h(Alert, { ...props, canOutsideClickCancel: true, canEscapeKeyCancel: true, loading: true }, 'Discard?'))
  for (const button of screen.getAllByRole('button')) expect(button.hasAttribute('disabled')).toBe(true)
  fireEvent.mouseDown(backdrop)
  fireEvent.keyDown(popup, { key: 'Escape' })
  expect(onCancel).toHaveBeenCalledTimes(2)
})

it('unmounts collapsed content and remounts it when reopened', async () => {
  const panel = (isOpen: boolean) => h(Collapse, { isOpen }, 'Actions')
  const { rerender } = render(panel(true))
  expect(screen.getByText('Actions')).toBeTruthy()
  rerender(panel(false))
  await waitFor(() => expect(screen.queryByText('Actions')).toBeNull())
  rerender(panel(true))
  expect(screen.getByText('Actions')).toBeTruthy()
})
