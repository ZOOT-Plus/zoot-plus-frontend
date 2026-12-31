import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { createCustomLevel } from '../../models/level'
import { i18n } from '../../i18n/i18n'
import { OperationUploader } from './OperationUploader'

const upload = vi.hoisted(() => vi.fn())
vi.mock('apis/operation', () => ({ createOperation: upload, useRefreshOperations: () => vi.fn() }))
vi.mock('components/Toaster', () => ({ AppToaster: { show: vi.fn() } }))
const levels = vi.hoisted(() => vi.fn())
vi.mock('apis/level', () => ({ useLevels: levels }))
afterEach(cleanup)

it('shows a level error without a render loop and clears it on recovery', () => {
  levels.mockReturnValue({ data: [], error: new Error('levels unavailable') })
  const view = render(createElement(OperationUploader))
  expect(screen.getByText('levels unavailable')).toBeTruthy()
  levels.mockReturnValue({ data: [] })
  view.rerender(createElement(OperationUploader))
  expect(screen.queryByText('levels unavailable')).toBeNull()
})

it('keeps successful files out of the next request when a batch partially fails', async () => {
  levels.mockReturnValue({ data: [createCustomLevel('1-7')] })
  upload.mockResolvedValueOnce(1).mockRejectedValueOnce(new Error('quota')).mockResolvedValueOnce(2)
  const { container } = render(createElement(OperationUploader))
  const files = ['one', 'two'].map((title) => ({
    name: title + '.json',
    type: title === 'one' ? 'application/json' : '',
    text: async () => JSON.stringify({ stage_name: '1-7', doc: { title } }),
  }))
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files } })
  await screen.findByText('two')
  const submit = screen.getByRole('button', { name: i18n.components.uploader.OperationUploader.upload })
  fireEvent.click(submit)
  await screen.findByText(/quota/)
  fireEvent.click(submit)
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(3))
  expect(upload.mock.calls.map(([request]) => JSON.parse(request.content).doc.title)).toEqual(['one', 'two', 'two'])
  expect(screen.queryByText(/quota/)).toBeNull()
  fireEvent.click(submit)
  expect(upload).toHaveBeenCalledTimes(3)
})
