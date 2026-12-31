import { atom, useSetAtom } from 'jotai'
import { type Draft, draftArchive, useDraftTimer } from '../../editor/drafts'

import { EditorState, defaultEditorState, editorAtoms } from './editor-state'
import { dehydrateOperation } from './reconciliation'

export const AUTO_SAVE_INTERVAL = 1000 * 60 * 5 // 5 minute
export const AUTO_SAVE_LIMIT = 10

const defaultEditorStateStringified = JSON.stringify(defaultEditorState)

export const editorArchiveAtom = draftArchive<Draft<EditorState>>('zoot-plus-editor2-autosave')
export const editorSaveAtom = atom(null, (get, set) => {
  const state = get(editorAtoms.editor)
  const dehydratedState = {
    ...state,
    operation: dehydrateOperation(state.operation),
  }

  // this will drop undefined properties but we don't care
  const stringifiedState = JSON.stringify(dehydratedState)

  const records = get(editorArchiveAtom)
  if (stringifiedState === defaultEditorStateStringified || JSON.stringify(records[0]?.v) === stringifiedState) {
    return false
  }

  const record = { v: JSON.parse(stringifiedState) as EditorState, t: Date.now() }
  set(editorArchiveAtom, [record, ...records].slice(0, AUTO_SAVE_LIMIT))
  return true
})

export function useAutosave() {
  const save = useSetAtom(editorSaveAtom)
  useDraftTimer(AUTO_SAVE_INTERVAL, save)
}
