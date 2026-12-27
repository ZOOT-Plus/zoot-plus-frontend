import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { createElement } from 'react'
import { useForm } from 'react-hook-form'
import { afterEach, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n/i18n'
import { CopilotDocV1 } from '../../../models/copilot.schema'
import { toMaaOperation } from '../converter'
import { FloatingMapContext } from '../floatingMap/FloatingMapContext'
import { EditorActions } from './EditorActions'

vi.mock('../../../apis/level', () => ({ useLevels: () => ({ data: [] }) }))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const t = i18n.components.editor
const speed = CopilotDocV1.Type.SpeedUp

function renderActions(actions: CopilotDocV1.Action[]) {
  const { result } = renderHook(() => useForm<CopilotDocV1.Operation>({ defaultValues: { actions } }))
  render(createElement(EditorActions, { control: result.current.control }), { wrapper: FloatingMapContext })
  return {
    edit: (index: number) => fireEvent.click(screen.getAllByTitle(t.CardOptions.edit)[index]),
    pre: screen.getByPlaceholderText(t.action.EditorActionDelay.pre_delay) as HTMLInputElement,
    post: screen.getByPlaceholderText(t.action.EditorActionDelay.post_delay) as HTMLInputElement,
    exportActions: () => toMaaOperation(result.current.getValues()).actions,
  }
}

it('replaces a v2 post delay with zero without exporting conflicting delays', async () => {
  const { edit, post, exportActions } = renderActions([{ type: speed, postDelay: 6000 }])
  edit(0)
  await waitFor(() => expect(post.value).toBe('6000'))
  fireEvent.change(post, { target: { value: '0' } })
  fireEvent.submit(post.closest('form')!)
  await waitFor(() => expect(exportActions()).toEqual([{ type: speed, rear_delay: 0 }]))
})

it('resets both delays when switching directly to an action without delays', async () => {
  const { edit, pre, post } = renderActions([{ type: speed, preDelay: 300, rearDelay: 6000 }, { type: speed }])
  edit(0)
  await waitFor(() => expect([pre.value, post.value]).toEqual(['300', '6000']))
  edit(1)
  await waitFor(() => expect([pre.value, post.value]).toEqual(['', '']))
})

it('preserves newly typed delays when the type of the same action changes', async () => {
  vi.useFakeTimers()
  const { edit, pre, post, exportActions } = renderActions([{ type: speed }])
  const types = i18n.models.types.action_type
  edit(0)
  act(() => void vi.runOnlyPendingTimers())
  fireEvent.change(pre, { target: { value: '300' } })
  fireEvent.change(post, { target: { value: '0' } })
  fireEvent.click(screen.getByText(types.speed_up.title, { selector: 'button span' }))
  fireEvent.click(within(screen.getByRole('listbox')).getByText(types.output.title))
  act(() => void vi.runOnlyPendingTimers())
  vi.useRealTimers()
  fireEvent.submit(post.closest('form')!)
  await waitFor(() =>
    expect(exportActions()).toEqual([{ type: CopilotDocV1.Type.Output, pre_delay: 300, rear_delay: 0 }]),
  )
})

it('clears the preferred delay rather than exporting an empty string or the fallback', async () => {
  const { edit, post, exportActions } = renderActions([{ type: speed, postDelay: 0, rearDelay: 6000 }])
  edit(0)
  await waitFor(() => expect(post.value).toBe('0'))
  fireEvent.click(within(post.parentElement!).getByRole('button', { hidden: true }))
  fireEvent.submit(post.closest('form')!)
  await waitFor(() => expect(exportActions()).toEqual([{ type: speed }]))
})

it('keeps delays when initializing the special fields for a camera move', async () => {
  const { edit, pre, post } = renderActions([
    { type: CopilotDocV1.Type.MoveCamera, distance: [3, 0], preDelay: 300, postDelay: 6000 },
  ])
  edit(0)
  await screen.findByDisplayValue('3')
  expect([pre.value, post.value]).toEqual(['300', '6000'])
})

it('does not restore a cancelled action in the new action form', () => {
  vi.useFakeTimers()
  const { edit, pre, post } = renderActions([{ type: speed, preDelay: 300, postDelay: 6000, doc: 'cancelled' }])
  edit(0)
  fireEvent.click(screen.getByText(t.action.EditorActionAdd.cancel_edit))
  act(() => void vi.runOnlyPendingTimers())
  expect([pre.value, post.value]).toEqual(['', ''])
  expect(screen.queryByDisplayValue('cancelled')).toBeNull()
})
