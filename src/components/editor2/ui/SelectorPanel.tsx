import { Button } from 'components/ui/Button'
import { Icon } from 'components/ui/Icon'
import { MapPinned, Users } from 'lucide-react'
import clsx from 'clsx'
import { useAtom } from 'jotai'

import { useTranslation } from '../../../i18n/i18n'
import { editorAtoms } from '../core/editor-state'
import { LevelMap } from './action/LevelMap'
import { OperatorSheet } from './operator/sheet/OperatorSheet'
import s from './SelectorPanel.module.css'

export const SelectorPanel = () => {
  const labels = useTranslation().components.editor2.SelectorPanel
  const [mode, setMode] = useAtom(editorAtoms.selectorPanelMode)

  return (
    <>
      <div className={clsx(s.switcher, mode === 'operator' && s.operatorMode)}>
        <Button
          minimal
          aria-label={labels.operator}
          aria-pressed={mode === 'operator'}
          icon={<Icon icon={Users} size={14} className={clsx(mode === 'operator' && s.selected)} />}
          className={s.modeButton}
          onClick={() => setMode('operator')}
        />
        <Button
          minimal
          aria-label={labels.map}
          aria-pressed={mode === 'map'}
          icon={<Icon icon={MapPinned} size={14} className={clsx(mode === 'map' && s.selected)} />}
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
