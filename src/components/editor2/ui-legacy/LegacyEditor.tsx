import { useAtomValue } from 'jotai'
import { FC, useEffect } from 'react'

import { useLevels } from '../../../apis/level'
import { findLevelByStageName } from '../../../models/level'
import { CopilotType } from '../../../models/operation'
import { useCurrentSize } from '../../../utils/useCurrenSize'
import { FloatingMap } from '../../editor/floatingMap/FloatingMap'
import { FloatingMapContext, useFloatingMap } from '../../editor/floatingMap/FloatingMapContext'
import { editorAtoms } from '../core/editor-state'
import { LegacyActionEditor } from './LegacyActionEditor'
import { LegacyInfoEditor } from './LegacyInfoEditor'
import { LegacyPerformerEditor } from './LegacyPerformerEditor'
import s from './LegacyEditor.module.css'

export const LegacyEditor: FC = () => (
  <FloatingMapContext>
    <LegacyEditorBody />
    <LegacyFloatingMapBreakpoint />
  </FloatingMapContext>
)

const LegacyFloatingMapBreakpoint: FC = () => {
  const { isLG } = useCurrentSize()
  return isLG ? null : <FloatingMap />
}

const LegacyEditorBody: FC = () => {
  const metadata = useAtomValue(editorAtoms.metadata)
  const operationBase = useAtomValue(editorAtoms.operationBase)
  const { data: levels } = useLevels()
  const { setLevel } = useFloatingMap()

  useEffect(() => {
    setLevel(operationBase.stageName ? findLevelByStageName(levels, operationBase.stageName) : undefined)
  }, [levels, operationBase.stageName, setLevel])

  const isVideo = metadata.type === CopilotType.VIDEO

  return (
    <div className={`panel-shadow ${s.editor}`}>
      <div className={s.scroll}>
        <LegacyInfoEditor />
        <div className={s.divider} />
        <LegacyPerformerEditor />
        {!isVideo && <LegacyActionEditor />}
      </div>
    </div>
  )
}
