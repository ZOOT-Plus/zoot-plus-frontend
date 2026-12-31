import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement as h } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import { i18n } from '../i18n/i18n'
import { EditorPage } from './editor'

const request = vi.hoisted(() => ({ save: vi.fn(), title: 'Loaded' }))
vi.mock('../apis/operation', () => ({
  useEditableOperation: () => ({
    save: request.save,
    data: { status: 'PUBLIC', content: JSON.stringify({ stage_name: '1-7', doc: { title: request.title } }) },
  }),
}))
vi.mock('../apis/level', () => ({ useLevels: () => ({ data: [] }) }))
vi.mock('../components/editor2/ui/SelectorPanel', () => ({ SelectorPanel: () => null }))

afterEach(cleanup)

it('keeps edits and undo history across a same-ID refresh during save and archives the live draft on exit', async () => {
  let finish!: () => void
  request.save.mockReturnValue(
    new Promise<number>((resolve) => {
      finish = () => resolve(42)
    }),
  )
  const page = () =>
    h(
      MemoryRouter,
      { initialEntries: ['/editor/42'] },
      h(
        Routes,
        null,
        h(Route, { path: '/editor/:id', element: h(EditorPage) }),
        h(Route, { path: '/', element: h('div', null, 'Saved') }),
      ),
    )
  const { rerender } = render(page())
  const title = await screen.findByDisplayValue('Loaded')
  fireEvent.change(title, { target: { value: 'Submitted' } })
  fireEvent.blur(title)
  fireEvent.click(screen.getByText(i18n.pages.editor.edit.submit))
  expect(request.save).toHaveBeenCalledWith(
    expect.objectContaining({ doc: expect.objectContaining({ title: 'Submitted' }) }),
    expect.anything(),
  )
  fireEvent.change(title, { target: { value: 'Newer' } })
  request.title = 'Submitted'
  rerender(page())
  expect(screen.getByDisplayValue('Newer')).toBe(title)
  fireEvent.click(screen.getByTitle(i18n.components.editor2.EditorToolbar.undo))
  expect(screen.getByDisplayValue('Submitted')).toBe(title)
  fireEvent.click(screen.getByTitle(i18n.components.editor2.EditorToolbar.redo))
  await act(async () => finish())
  await screen.findByText('Saved')
  const [draft] = JSON.parse(localStorage.getItem('zoot-plus-editor2-autosave')!)
  expect(draft.v.operation.doc.title).toBe('Newer')
})
