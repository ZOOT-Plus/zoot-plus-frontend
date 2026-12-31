import { Alert } from 'components/ui/Dialog'
import { Button } from 'components/ui/Button'
import { H4 } from 'components/ui/Display'
import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { FieldValues, UseFormReset } from 'react-hook-form'

import { useTranslation } from '../../i18n/i18n'
import s from './EditorControls.module.css'

export const EditorResetButton = <T extends FieldValues>({
  reset,
  entityName,
}: {
  reset: UseFormReset<T>
  entityName: string
}) => {
  const t = useTranslation()
  const [resetDialogOpen, setResetDialogOpen] = useState(false)

  return (
    <>
      <Alert
        isOpen={resetDialogOpen}
        confirmButtonText={t.components.editor.EditorResetButton.reset}
        cancelButtonText={t.components.editor.EditorResetButton.cancel}
        icon={RotateCcw}
        intent="danger"
        canOutsideClickCancel
        onCancel={() => setResetDialogOpen(false)}
        onConfirm={() => {
          reset()
          setResetDialogOpen(false)
        }}
      >
        <H4>
          {t.components.editor.EditorResetButton.reset_entity({
            entityName,
          })}
        </H4>
        <p>
          {t.components.editor.EditorResetButton.confirm_reset({
            entityName,
          })}
        </p>
      </Alert>

      <Button className={s.reset} icon={RotateCcw} minimal intent="danger" onClick={() => setResetDialogOpen(true)}>
        {t.components.editor.EditorResetButton.reset_button}
      </Button>
    </>
  )
}
