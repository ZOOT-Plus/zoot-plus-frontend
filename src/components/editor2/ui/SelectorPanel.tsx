import { Button } from 'components/ui/Button'
import { Icon } from 'components/ui/Icon'
import { ScanLine, Users } from 'lucide-react'
import clsx from 'clsx'
import { useAtom } from 'jotai'

import { editorAtoms } from '../core/editor-state'
import { LevelMap } from './action/LevelMap'
import { OperatorSheet } from './operator/sheet/OperatorSheet'
import s from './SelectorPanel.module.css'

export const SelectorPanel = () => {
  const [mode, setMode] = useAtom(editorAtoms.selectorPanelMode)

  return (
    <>
      <div className={clsx(s.switcher, mode === 'operator' && s.operatorMode)}>
        <Button
          minimal
          icon={<Icon icon={Users} size={14} className={clsx(mode === 'operator' && s.selected)} />}
          className={s.modeButton}
          onClick={() => setMode('operator')}
        />
        <Button
          minimal
          icon={<Icon icon={ScanLine} size={14} className={clsx(mode === 'map' && s.selected)} />}
          className={s.modeButton}
          onClick={() => setMode('map')}
        />
      </div>

      <div className={clsx(s.panel, mode !== 'operator' && s.inactive)}>
        <OperatorSheet />
      </div>
      <div className={clsx(s.panel, mode !== 'map' && s.inactive)}>
        <LevelMap className={s.map} />
      </div>
    </>
  )
}
