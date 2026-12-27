import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { FC, memo } from 'react'

import { CopilotType } from '../../models/operation'
import { useCurrentSize } from '../../utils/useCurrenSize'
import { useAutosave } from './core/autosave'
import { editorAtoms } from './core/editor-state'
import { useEditorHistoryKeyboard } from './core/hotkey'
import { LegacyEditor } from './ui-legacy/LegacyEditor'
import { ActionEditor } from './ui/action/ActionEditor'
import { EditorSplit } from './ui/EditorSplit'
import { EditorToolbar } from './ui/EditorToolbar'
import { InfoEditor } from './ui/info/InfoEditor'
import { OperatorEditor } from './ui/operator/OperatorEditor'
import { SelectorPanel } from './ui/SelectorPanel'
import { Validator } from './ui/Validator'

interface OperationEditorProps {
  subtitle?: string
  submitAction: string
  onSubmit: () => void
}

export const OperationEditor: FC<OperationEditorProps> = memo(({ subtitle, submitAction, onSubmit }) => {
  useAutosave()
  useEditorHistoryKeyboard()
  const { isMD } = useCurrentSize()
  const metadata = useAtomValue(editorAtoms.metadata)
  const { legacyUI } = useAtomValue(editorAtoms.config)
  const isVideo = metadata.type === CopilotType.VIDEO

  return (
    <div className="-mt-14 pt-14 md:h-screen flex flex-col">
      <Validator />
      <EditorToolbar subtitle={subtitle} submitAction={submitAction} onSubmit={onSubmit} />
      <div className={clsx('grow min-h-0')}>
        {legacyUI ? (
          <LegacyEditor />
        ) : isMD ? (
          <div className="panel-shadow">
            <InfoEditor />
            <OperatorEditor />
            {!isVideo && <ActionEditor />}
          </div>
        ) : (
          <EditorSplit orientation="horizontal">
            <EditorSplit orientation="vertical">
              <SelectorPanel />
              <OperatorEditor />
            </EditorSplit>
            <div className="h-full overflow-auto">
              <InfoEditor />
              {!isVideo && <ActionEditor />}
            </div>
          </EditorSplit>
        )}
      </div>
    </div>
  )
})
OperationEditor.displayName = 'OperationEditor'
