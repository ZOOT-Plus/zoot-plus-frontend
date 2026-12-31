import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement as h } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { SWRConfig } from 'swr'
import { afterEach, expect, it, vi } from 'vitest'

import { authAtom } from '../../store/auth'
import { AddToOperationSetDialog } from './AddToOperationSet'

const api = vi.hoisted(() => ({ list: vi.fn(), add: vi.fn(), remove: vi.fn() }))
vi.mock('utils/zoot-plus-client', () => ({
  OperationSetApi: class {
    querySets = api.list
    addCopilotIds = api.add
    removeCopilotIds = api.remove
  },
}))
vi.mock('components/Toaster', () => ({ AppToaster: { show: vi.fn() } }))

afterEach(() => {
  cleanup()
  getDefaultStore().set(authAtom, {})
  vi.resetAllMocks()
})

function picker() {
  getDefaultStore().set(authAtom, { userId: '1' })
  const sets = [
    { id: 1, name: 'First', copilotIds: [] as number[] },
    { id: 2, name: 'Second', copilotIds: [9] },
  ]
  api.list.mockImplementation(() => ({ data: { data: structuredClone(sets), hasNext: false, total: 2 } }))
  api.add.mockImplementation(() => {
    sets[0].copilotIds = [9]
  })
  api.remove.mockImplementation(() => {
    sets[1].copilotIds = []
  })
  const onClose = vi.fn()
  const dialog = (key: number) =>
    h(
      SWRConfig,
      { value: { provider: () => new Map(), dedupingInterval: 60000 } },
      h(MemoryRouter, null, h(AddToOperationSetDialog, { key, isOpen: true, onClose, operationIds: [9] })),
    )
  const ui = render(dialog(1))
  return { onClose, reopen: () => ui.rerender(dialog(2)) }
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
const first = () => screen.getByRole<HTMLInputElement>('checkbox', { name: /First/ })
const second = () => screen.getByRole<HTMLInputElement>('checkbox', { name: /Second/ })

it('shows persisted membership when reopened inside the deduping interval', async () => {
  const { onClose, reopen } = picker()
  await screen.findByText('First')
  fireEvent.click(first())
  fireEvent.click(second())
  submit()
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  reopen()
  await waitFor(() => expect(first().checked).toBe(true))
  expect(second().checked).toBe(false)
  expect(api.list).toHaveBeenCalledTimes(2)
})

it('keeps failed changes pending without repeating a successful write on retry', async () => {
  api.remove.mockRejectedValueOnce(new Error('Try again'))
  const { onClose } = picker()
  await screen.findByText('First')
  fireEvent.click(first())
  fireEvent.click(second())
  submit()
  await screen.findByText(/Try again/)
  expect(onClose).not.toHaveBeenCalled()
  await waitFor(() => expect(second().checked).toBe(false))
  submit()
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(api.add).toHaveBeenCalledOnce()
  expect(api.remove).toHaveBeenCalledTimes(2)
})
