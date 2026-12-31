import { useAtomValue } from 'jotai'
import { FC } from 'react'

import { CopilotType } from '../../../models/operation'
import { useCurrentSize } from '../../../utils/useCurrenSize'
import { FloatingMap } from '../../editor-shared/floatingMap/FloatingMap'
import { FloatingMapContext } from '../../editor-shared/floatingMap/FloatingMapContext'
import { editorAtoms } from '../core/editor-state'
import { LegacyActionEditor } from './LegacyActionEditor'
import { InfoEditor } from '../ui/info/InfoEditor'
import { LegacyPerformerEditor } from './LegacyPerformerEditor'
import s from './LegacyEditor.module.css'

export const LegacyEditor: FC = () => {
  const { isLG } = useCurrentSize()
  const stageName = useAtomValue(editorAtoms.stageName)
  const isVideo = useAtomValue(editorAtoms.metadata).type === CopilotType.VIDEO

  return (
    <FloatingMapContext>
      <div className={`panel-shadow ${s.editor}`}>
        <div className={s.scroll}>
          <InfoEditor legacy />
          <div className={s.divider} />
          <LegacyPerformerEditor />
          {!isVideo && <LegacyActionEditor />}
        </div>
      </div>
      {!isLG && <FloatingMap stageName={stageName} />}
    </FloatingMapContext>
  )
}
