import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { i18n } from '../i18n/i18n'
import { CreatePage } from './create'

vi.mock('../apis/level', () => ({ useLevels: vi.fn().mockReturnValue({ data: [] }) }))
vi.mock('../components/editor/floatingMap/FloatingMap', () => ({ FloatingMap: () => null }))
vi.mock('../apis/operation', () => ({
  useOperation: () => ({
    data: {
      content: JSON.stringify({
        stage_name: 'test',
        minimum_required: 'v6.0.0',
        doc: { title: 'Loaded' },
        opers: [{ name: 'First' }, { name: 'Second' }],
        groups: [{ name: 'Team', opers: [{ name: 'Member' }] }],
        actions: [],
      }),
    },
  }),
}))

afterEach(() => {
  cleanup()
  localStorage.removeItem('zoot-plus-editor')
})

it('keeps the active operator editable across source formatting and metadata changes', async () => {
  render(h(CreatePage))
  const { CardOptions, source } = i18n.components.editor
  const row = (await screen.findByText('Second', { selector: 'h3' })).closest('li')!
  fireEvent.click(within(row).getByTitle(CardOptions.edit))
  fireEvent.click(screen.getByText(source.SourceEditorButton.edit_json))
  const input = within(await screen.findByRole('dialog')).getByRole('textbox') as HTMLTextAreaElement
  const doc = JSON.parse(input.value)
  fireEvent.change(input, { target: { value: JSON.stringify(doc) } })
  fireEvent.blur(input)
  doc.doc.title = 'Updated'
  fireEvent.change(input, { target: { value: JSON.stringify(doc) } })
  fireEvent.keyDown(input, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByDisplayValue('Updated')).toBeTruthy()
  expect(row.isConnected).toBe(true)
})

it('deletes a loaded operator by its form identity without exporting temporary IDs', async () => {
  render(h(CreatePage))
  const { CardOptions, source } = i18n.components.editor
  const row = (await screen.findByText('Second', { selector: 'h3' })).closest('li')!
  fireEvent.click(within(row).getByTitle(CardOptions.delete))
  fireEvent.click(await screen.findByRole('menuitem', { name: CardOptions.delete }))
  await waitFor(() => expect(row.isConnected).toBe(false))

  fireEvent.click(screen.getByText(source.SourceEditorButton.edit_json))
  const input = within(await screen.findByRole('dialog')).getByRole('textbox') as HTMLTextAreaElement
  expect(JSON.parse(input.value)).toMatchObject({ opers: [{ name: 'First' }], groups: [{ name: 'Team' }] })
  expect(input.value).not.toContain('"_id"')
})

it.each([0, 1])('does not add a history entry after restoring unmodified draft %i', async (index) => {
  const key = 'zoot-plus-editor'
  const { useAutosave } = i18n.components.editor
  render(h(CreatePage))
  const title = await screen.findByDisplayValue('Loaded')
  const save = () => fireEvent(window, new Event('beforeunload'))
  fireEvent.change(title, { target: { value: 'Previous draft' } })
  save()
  fireEvent.change(title, { target: { value: 'Latest draft' } })
  save()
  const before = localStorage.getItem(key)!
  const archive = JSON.parse(before)
  expect(archive).toHaveLength(2)

  fireEvent.change(title, { target: { value: 'Not saved' } })
  fireEvent.click(screen.getByText(/Auto-saved:|已自动保存：/))
  fireEvent.click((await screen.findAllByRole('menuitem'))[index])
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByText(useAutosave.confirm))
  const restored = await screen.findByDisplayValue(archive[index].v.doc.title)
  save()
  expect(localStorage.getItem(key)).toBe(before)

  fireEvent.change(restored, { target: { value: 'Changed after restoring' } })
  save()
  save()
  const after = JSON.parse(localStorage.getItem(key)!)
  expect(after).toHaveLength(3)
  expect(after[0].v.doc.title).toBe('Changed after restoring')
  expect(after.slice(1)).toEqual(archive)
})

it('keeps a full legacy archive when only loaded row IDs change', async () => {
  const key = 'zoot-plus-editor'
  const { unmount } = render(h(CreatePage))
  await screen.findByDisplayValue('Loaded')
  unmount()
  const [{ v }] = JSON.parse(localStorage.getItem(key)!)
  expect(v.opers[0]).not.toHaveProperty('_id')
  expect(v.groups[0].opers[0]).not.toHaveProperty('_id')
  v.opers[0]._id = 'old-operator'
  v.groups[0]._id = 'old-group'
  v.groups[0].opers[0].id = 'old-member'
  const full = JSON.stringify(
    Array.from({ length: 20 }, (_, index) => ({
      v: { ...v, doc: { ...v.doc, title: index ? 'Older ' + index : 'Loaded' } },
      t: Date.now() - index * 60_000,
    })),
  )
  localStorage.setItem(key, full)
  const reloaded = render(h(CreatePage))
  await screen.findByDisplayValue('Loaded')
  reloaded.unmount()
  expect(localStorage.getItem(key)).toBe(full)
})
