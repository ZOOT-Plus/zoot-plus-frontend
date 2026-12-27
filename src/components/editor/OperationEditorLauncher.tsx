import { Button } from 'components/ui/Button'
import { AppWindow } from 'lucide-react'
import { FC } from 'react'
import { Link } from 'react-router-dom'

import { useTranslation } from '../../i18n/i18n'
import s from './EditorControls.module.css'

export const OperationEditorLauncher: FC = () => {
  const t = useTranslation()

  return (
    <>
      <Link to="/create" className={s.launcher}>
        <Button large fill icon={AppWindow}>
          {t.components.editor.OperationEditorLauncher.launch_job_editor}
        </Button>
      </Link>
    </>
  )
}
