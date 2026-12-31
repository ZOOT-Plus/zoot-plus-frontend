import { useAtomValue, useStore } from 'jotai'
import { useAtomDevtools } from 'jotai-devtools'
import { useAtomCallback } from 'jotai/utils'
import { useCallback, useLayoutEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CopilotSetStatus } from 'zoot-plus-client'

import { OperationEditor } from 'components/editor2/Editor'

import { useEditableOperation } from '../apis/operation'
import { withSuspensable } from '../components/Suspensable'
import { AppToaster } from '../components/Toaster'
import { editorAtoms, historyAtom } from '../components/editor2/core/editor-state'
import { toEditorOperation, toMaaOperation } from '../components/editor2/core/reconciliation'
import { SourceEditorForRecovery } from '../components/editor2/ui/source/SourceEditor'
import { operationForParsing, ParsedOperation } from '../components/editor2/core/schema'
import { editorValidationAtom, normalizeIssues } from '../components/editor2/core/validation'
import { i18n, useTranslation } from '../i18n/i18n'
import { CopilotType } from '../models/operation'
import { formatError } from '../utils/error'
import { wrapErrorMessage } from '../utils/wrapErrorMessage'

export const EditorPage = withSuspensable(() => {
  const params = useParams()
  const navigate = useNavigate()
  const id = params.id ? +params.id : undefined
  const isNew = !id
  const { data: apiOperation, save } = useEditableOperation(id)
  const t = useTranslation().pages.editor
  const store = useStore()
  const fatalErrors = useAtomValue(editorAtoms.fatalErrors)

  if (process.env.NODE_ENV === 'development') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAtomDevtools(historyAtom, { name: 'editorStateAtom' })
  }

  const load = useCallback(
    (parsed: ParsedOperation) => {
      if (!apiOperation) throw new Error('Cannot recover a missing operation')
      store.set(editorAtoms.reset, {
        operation: toEditorOperation(parsed),
        metadata: {
          visibility: apiOperation.status === CopilotSetStatus.Public ? 'public' : 'private',
          type: apiOperation.type ?? CopilotType.PRTS,
          typeLocked: true,
          videoUrl: apiOperation.videoUrl ?? '',
        },
      })
    },
    [apiOperation, store],
  )

  // The route is keyed by document ID. Rechecking access on login/logout must
  // not reset edits or undo history when the same document is still readable.
  const initialized = useRef(false)
  useLayoutEffect(() => {
    if (initialized.current) return
    initialized.current = true
    if (!apiOperation) {
      store.set(editorAtoms.reset)
      return
    }
    try {
      load(operationForParsing.parse(JSON.parse(apiOperation.content)))
    } catch (e) {
      store.set(editorAtoms.fatalErrors, normalizeIssues(e))
    }
  }, [apiOperation, load, store])

  const handleSubmit = useAtomCallback(
    useCallback(
      async (get, set) => {
        const validationResult = set(editorValidationAtom)
        const submittable =
          validationResult.globalErrors.length === 0 && Object.keys(validationResult.entityErrors).length === 0
        if (!submittable) {
          set(editorAtoms.errorsVisible, true)
          AppToaster.show({
            message: i18n.pages.editor.validation_error,
            intent: 'danger',
          })
          return false
        }
        const metadata = get(editorAtoms.metadata)
        const type = metadata.type

        if (type === CopilotType.VIDEO && !metadata.videoUrl.trim()) {
          AppToaster.show({
            message: i18n.pages.editor.video_url_required,
            intent: 'danger',
          })
          return false
        }

        const status = metadata.visibility === 'public' ? CopilotSetStatus.Public : CopilotSetStatus.Private

        const operation = toMaaOperation(get(editorAtoms.operation))
        if (operation.doc) operation.doc.details ||= operation.doc.title

        const savedId = await wrapErrorMessage(
          (e) => i18n.pages.editor.upload_failed({ error: formatError(e) }),
          save(operation, { type, status, videoUrl: metadata.videoUrl }),
        )
        const message = id ? i18n.pages.editor.edit.success : i18n.pages.editor.create.success
        AppToaster.show({ message, intent: 'success' })
        await navigate(savedId ? `/?op=${savedId}` : '/')
        return true
      },
      [id, navigate, save],
    ),
  )

  return fatalErrors.length ? (
    <SourceEditorForRecovery input={apiOperation?.content || ''} onRecover={load} />
  ) : (
    <OperationEditor
      subtitle={isNew ? t.create.subtitle : t.edit.subtitle}
      submitAction={isNew ? t.create.submit : t.edit.submit}
      onSubmit={handleSubmit}
    />
  )
})
