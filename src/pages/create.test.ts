import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createElement as h } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import { i18n } from '../i18n/i18n'
import { CreatePage } from './create'

vi.mock('../apis/level', () => ({ useLevels: vi.fn().mockReturnValue({ data: [] }) }))
vi.mock('../components/editor-shared/floatingMap/FloatingMap', () => ({ FloatingMap: () => null }))
const save = vi.hoisted(() => vi.fn().mockResolvedValue(42))
vi.mock('../apis/operation', () => ({
  useEditableOperation: (id?: number) => ({
    save: () => save(id),
    data: {
      status: 'PUBLIC',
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

function renderPage() {
  const route = h(Route, { path: '/create/:id?', element: h(CreatePage) })
  return render(h(MemoryRouter, { initialEntries: ['/create'] }, h(Routes, {}, route)))
}

afterEach(() => {
  cleanup()
  localStorage.removeItem('zoot-plus-editor')
})

it('keeps the active operator editable across source formatting and metadata changes', async () => {
  renderPage()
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
  renderPage()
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
  renderPage()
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
  const { unmount } = renderPage()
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
  const reloaded = renderPage()
  await screen.findByDisplayValue('Loaded')
  reloaded.unmount()
  expect(localStorage.getItem(key)).toBe(full)
})

it('preserves private video settings outside the operation when restoring a draft', async () => {
  const key = 'zoot-plus-editor'
  const {
    CopilotTypePicker: picker,
    editor: { useAutosave },
  } = i18n.components
  const first = renderPage()
  fireEvent.click(await screen.findByRole('button', { name: picker.type_video }))
  const url = 'https://www.bilibili.com/video/BV1QA'
  fireEvent.change(screen.getByPlaceholderText(/https?:/), { target: { value: url } })
  const visibility = () => screen.getByRole('checkbox', { name: i18n.pages.create.public }) as HTMLInputElement
  expect(visibility().checked).toBe(true)
  fireEvent.click(visibility())
  first.unmount()
  const before = localStorage.getItem(key)!
  expect(JSON.stringify(JSON.parse(before)[0].v)).not.toContain(url)
  renderPage()
  fireEvent.click(await screen.findByText(/Auto-saved:|已自动保存：/))
  fireEvent.click(await screen.findByRole('menuitem'))
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByText(useAutosave.confirm))
  expect(await screen.findByDisplayValue(url)).toBeTruthy()
  expect(visibility().checked).toBe(false)
  fireEvent(window, new Event('pagehide'))
  expect(localStorage.getItem(key)).toBe(before)
})

it('updates the newly published ID rather than uploading a duplicate on the next save', async () => {
  save.mockClear()
  renderPage()
  const title = await screen.findByDisplayValue('Loaded')
  fireEvent.click(screen.getByRole('button', { name: i18n.pages.create.publish }))
  const update = await screen.findByRole('button', { name: i18n.pages.create.update })
  fireEvent.change(title, { target: { value: 'Updated' } })
  fireEvent.click(update)
  await waitFor(() => expect(save.mock.calls).toEqual([[undefined], [42]]))
})

it('does not restore a removed member when saving a pending group rename', async () => {
  renderPage()
  const { CardOptions } = i18n.components.editor
  const group = (await screen.findByText('Team', { selector: 'h3' })).parentElement!
  fireEvent.click(within(group).getByTitle(CardOptions.edit))
  fireEvent.change(await screen.findByDisplayValue('Team'), { target: { value: 'Renamed' } })
  const member = screen.getByText('Member', { selector: 'h3' }).closest('li')!
  fireEvent.click(within(member).getByTitle(CardOptions.delete))
  fireEvent.click(await screen.findByRole('menuitem', { name: CardOptions.delete }))
  await waitFor(() => expect(member.isConnected).toBe(false))
  fireEvent.submit(screen.getByDisplayValue('Renamed').closest('form')!)
  await screen.findByText('Renamed', { selector: 'h3' })
  expect(screen.queryByText('Member', { selector: 'h3' })).toBeNull()
})

it('keeps the publishing type locked for draft restores before and after the first response', async () => {
  const { CopilotTypePicker: picker } = i18n.components
  const key = 'zoot-plus-editor'
  const v = { stageName: 'test', doc: { title: 'Other type' }, opers: [], groups: [], actions: [] }
  localStorage.setItem(
    key,
    JSON.stringify([
      {
        t: Date.now(),
        v,
        settings: {
          type: 'VIDEO',
          videoUrl: 'https://example.org/guide',
          status: 'PRIVATE',
        },
      },
    ]),
  )
  let finish!: (id: number) => void
  save.mockClear().mockReturnValueOnce(
    new Promise<number>((resolve) => {
      finish = resolve
    }),
  )
  renderPage()
  const title = await screen.findByDisplayValue('Loaded')
  fireEvent.click(screen.getByRole('button', { name: i18n.pages.create.publish }))
  await waitFor(() => expect(save).toHaveBeenCalledOnce())
  const tryRestore = async () => {
    expect((screen.getByRole('button', { name: picker.type_video }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByText(/Auto-saved:|已自动保存：/))
    const item = await screen.findByRole('menuitem', { name: /Other type/ })
    expect(item.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(item)
    expect(screen.queryByRole('alertdialog')).toBeNull()
    fireEvent.keyDown(item, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menuitem')).toBeNull())
  }
  await tryRestore()
  finish(43)
  const update = await screen.findByRole('button', { name: i18n.pages.create.update })
  await tryRestore()
  fireEvent.change(title, { target: { value: 'Next' } })
  fireEvent.click(update)
  await waitFor(() => expect(save.mock.calls).toEqual([[undefined], [43]]))
})
