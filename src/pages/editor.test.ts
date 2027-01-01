import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { getDefaultStore } from 'jotai'
import { createElement as h } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import { DocumentPage } from '../components/DocumentPage'
import { AppToaster } from '../components/Toaster'
import { editorAtoms } from '../components/editor2/core/editor-state'
import { i18n } from '../i18n/i18n'
import { EditorPage } from './editor'

const request = vi.hoisted(() => ({ save: vi.fn(), title: 'Loaded', ids: [] as (number | undefined)[] }))
vi.mock('../apis/operation', () => ({
  useEditableOperation: (id?: number) => ({
    save: (...args: unknown[]) => {
      request.ids.push(id)
      return request.save(...args)
    },
    data: id
      ? { status: 'PUBLIC', content: JSON.stringify({ stage_name: '1-7', doc: { title: request.title } }) }
      : undefined,
  }),
}))
vi.mock('../apis/level', () => ({ useLevels: () => ({ data: [] }) }))
vi.mock('../components/editor2/ui/SelectorPanel', () => ({ SelectorPanel: () => null }))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  getDefaultStore().set(editorAtoms.config, { keepEditingAfterSave: false })
  request.save.mockReset()
  request.ids.length = 0
  request.title = 'Loaded'
})

function documentPage(initialPath: string) {
  const path = '/editor/:id?'
  return h(
    MemoryRouter,
    { initialEntries: [initialPath] },
    h(
      Routes,
      null,
      h(Route, { path, element: h(DocumentPage, { path, page: EditorPage }) }),
      h(Route, { path: '/', element: h('div', null, 'Saved') }),
    ),
  )
}

it('keeps edits and undo history across a same-ID refresh during save and archives the live draft on exit', async () => {
  let finish!: () => void
  request.save.mockReturnValue(
    new Promise<number>((resolve) => {
      finish = () => resolve(42)
    }),
  )
  const { rerender } = render(documentPage('/editor/42'))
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
  rerender(documentPage('/editor/42'))
  expect(screen.getByDisplayValue('Newer')).toBe(title)
  fireEvent.click(screen.getByTitle(i18n.components.editor2.EditorToolbar.undo))
  expect(screen.getByDisplayValue('Submitted')).toBe(title)
  fireEvent.click(screen.getByTitle(i18n.components.editor2.EditorToolbar.redo))
  await act(async () => finish())
  await screen.findByText('Saved')
  const [draft] = JSON.parse(localStorage.getItem('zoot-plus-editor2-autosave')!)
  expect(draft.v.operation.doc.title).toBe('Newer')
})

function openSaveSetting() {
  const settings = i18n.components.editor2.Settings
  fireEvent.click(screen.getByTitle(settings.title))
  const dialog = within(screen.getByRole('dialog'))
  return dialog.getByRole<HTMLInputElement>('checkbox', { name: settings.keep_editing_after_save })
}

const closeSettings = () => fireEvent.click(screen.getByRole('button', { name: i18n.common.close }))

it('keeps the live editor and history when saving an existing job with the option enabled', async () => {
  // Preferences saved before this option existed must keep their values.
  localStorage.setItem('prts-editor-config', JSON.stringify({ historyLimit: 35 }))
  let finish!: () => void
  request.save.mockReturnValue(
    new Promise<number>((resolve) => {
      finish = () => resolve(42)
    }),
  )
  render(documentPage('/editor/42'))
  const title = await screen.findByDisplayValue('Loaded')
  expect(screen.queryByText(i18n.components.editor2.Settings.keep_editing_after_save)).toBeNull()
  const setting = openSaveSetting()
  expect(setting.checked).toBe(false)
  fireEvent.click(setting)
  closeSettings()
  expect(JSON.parse(localStorage.getItem('prts-editor-config')!)).toMatchObject({
    historyLimit: 35,
    keepEditingAfterSave: true,
  })
  fireEvent.change(title, { target: { value: 'Submitted' } })
  fireEvent.blur(title)
  const save = screen.getByRole('button', { name: i18n.pages.editor.edit.submit })
  fireEvent.click(save)
  expect(openSaveSetting().disabled).toBe(true)
  closeSettings()
  fireEvent.change(title, { target: { value: 'Newer' } })
  await act(async () => finish())
  expect(screen.getByDisplayValue('Newer')).toBe(title)
  expect(screen.queryByText('Saved')).toBeNull()
  fireEvent.click(screen.getByTitle(i18n.components.editor2.EditorToolbar.undo))
  expect(screen.getByDisplayValue('Submitted')).toBe(title)
  fireEvent.click(screen.getByTitle(i18n.components.editor2.EditorToolbar.redo))
  expect(screen.getByDisplayValue('Newer')).toBe(title)
  // The author's preference survives subsequent saves, but can be turned off.
  const savedSetting = openSaveSetting()
  expect(savedSetting.checked).toBe(true)
  fireEvent.click(savedSetting)
  closeSettings()
  request.save.mockResolvedValue(42)
  fireEvent.click(save)
  await screen.findByText('Saved')
})

it('promotes a created document, preserves newer edits, and updates the new ID on the next save', async () => {
  let finish!: () => void
  request.save.mockReturnValue(
    new Promise<number>((resolve) => {
      finish = () => resolve(42)
    }),
  )
  localStorage.setItem('prts-editor-config', JSON.stringify({ keepEditingAfterSave: true }))
  render(documentPage('/editor'))
  const stage = await screen.findByPlaceholderText(i18n.components.editor2.LevelSelect.placeholder)
  fireEvent.focus(stage)
  fireEvent.change(stage, { target: { value: '1-7' } })
  fireEvent.click(await screen.findByText(i18n.components.editor2.LevelSelect.use_custom_level({ name: '1-7' })))
  const title = await screen.findByDisplayValue('1-7')
  fireEvent.change(title, { target: { value: 'Submitted' } })
  fireEvent.blur(title)
  fireEvent.click(screen.getByRole('button', { name: i18n.pages.editor.create.submit }))
  expect(request.ids).toEqual([undefined])
  fireEvent.change(title, { target: { value: 'Newer draft' } })
  request.title = 'Submitted'
  await act(async () => finish())
  const update = await screen.findByRole('button', { name: i18n.pages.editor.edit.submit })
  expect(screen.getByDisplayValue('Newer draft')).toBe(title)
  const videoType = screen.getByRole('button', { name: i18n.components.CopilotTypePicker.type_video })
  expect(videoType.hasAttribute('disabled')).toBe(true)
  fireEvent.click(screen.getByTitle(i18n.components.editor2.EditorToolbar.undo))
  expect(screen.getByDisplayValue('Submitted')).toBe(title)
  expect(videoType.hasAttribute('disabled')).toBe(true)
  fireEvent.click(screen.getByTitle(i18n.components.editor2.EditorToolbar.redo))
  request.save.mockResolvedValue(42)
  fireEvent.click(update)
  await waitFor(() => expect(request.ids).toEqual([undefined, 42]))
  expect(request.save).toHaveBeenLastCalledWith(
    expect.objectContaining({ doc: expect.objectContaining({ title: 'Newer draft' }) }),
    expect.anything(),
  )
})

it('archives an incompatible in-flight type change instead of attaching it to the published ID', async () => {
  let finish!: () => void
  request.save.mockReturnValue(
    new Promise<number>((resolve) => {
      finish = () => resolve(42)
    }),
  )
  getDefaultStore().set(editorAtoms.config, { keepEditingAfterSave: true })
  render(documentPage('/editor'))
  const stage = await screen.findByPlaceholderText(i18n.components.editor2.LevelSelect.placeholder)
  fireEvent.focus(stage)
  fireEvent.change(stage, { target: { value: '1-7' } })
  fireEvent.click(await screen.findByText(i18n.components.editor2.LevelSelect.use_custom_level({ name: '1-7' })))
  fireEvent.click(screen.getByRole('button', { name: i18n.pages.editor.create.submit }))
  expect(request.ids).toEqual([undefined])
  fireEvent.click(screen.getByRole('button', { name: i18n.components.CopilotTypePicker.type_video }))
  const videoUrl = 'https://www.bilibili.com/video/BV1'
  fireEvent.change(screen.getByPlaceholderText(/https?:/), { target: { value: videoUrl } })
  await act(async () => finish())
  await screen.findByRole('button', { name: i18n.pages.editor.edit.submit })
  expect(screen.queryByDisplayValue(videoUrl)).toBeNull()
  const [draft] = JSON.parse(localStorage.getItem('zoot-plus-editor2-autosave')!)
  expect(draft.v.metadata).toMatchObject({ type: 'VIDEO', videoUrl })
  expect(getDefaultStore().get(editorAtoms.metadata)).toMatchObject({ type: 'PRTS', typeLocked: true })
})

it('does not navigate after validation or API failure when continuing is enabled', async () => {
  request.save.mockRejectedValue(new Error('Upload failed'))
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    getDefaultStore().set(editorAtoms.config, { keepEditingAfterSave: true })
    render(documentPage('/editor/42'))
    const title = await screen.findByDisplayValue('Loaded')
    fireEvent.change(title, { target: { value: '' } })
    const save = screen.getByRole('button', { name: i18n.pages.editor.edit.submit })
    fireEvent.click(save)
    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false))
    expect(request.save).not.toHaveBeenCalled()
    fireEvent.change(title, { target: { value: 'Valid title' } })
    fireEvent.click(save)
    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false))
    expect(request.save).toHaveBeenCalledTimes(1)
    expect(screen.getByDisplayValue('Valid title')).toBe(title)
    expect(getDefaultStore().get(editorAtoms.config).keepEditingAfterSave).toBe(true)
  } finally {
    spy.mockRestore()
  }
})

it.each(['success', 'failure'])('ignores a late save %s after leaving the editor', async (result) => {
  const toast = vi.spyOn(AppToaster, 'show')
  let finish!: () => void
  request.save.mockReturnValue(
    new Promise<number>((resolve, reject) => {
      finish = () => (result === 'success' ? resolve(42) : reject(new Error('Upload failed')))
    }),
  )
  const { unmount } = render(documentPage('/editor/42'))
  await screen.findByDisplayValue('Loaded')
  fireEvent.click(screen.getByText(i18n.pages.editor.edit.submit))
  expect(request.save).toHaveBeenCalledOnce()
  unmount()
  await act(async () => finish())
  expect(toast).not.toHaveBeenCalled()
})
