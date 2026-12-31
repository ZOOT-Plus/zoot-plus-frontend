import { Button } from 'components/ui/Button'
import { Dialog, type DialogProps } from 'components/ui/Dialog'
import { Folder } from 'lucide-react'
import { lazy, useState } from 'react'

import { Suspensable } from 'components/Suspensable'
import type { OperationSet } from 'models/operation-set'

import { useTranslation } from '../../i18n/i18n'
import s from './OperationSet.module.css'

const OperationSetForm = lazy(() => import('./OperationSetForm'))

export function OperationSetEditorLauncher() {
  const t = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button large fill icon={Folder} onClick={() => setIsOpen(true)}>
        {t.components.operationSet.OperationSetEditor.create_job_set}
      </Button>
      <OperationSetEditorDialog isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}

interface OperationSetEditorDialogProps extends DialogProps {
  operationSet?: OperationSet
  isOpen: boolean
  onClose: () => void
}

export function OperationSetEditorDialog({ isOpen, onClose, operationSet, ...props }: OperationSetEditorDialogProps) {
  const messages = useTranslation().components.operationSet.OperationSetEditor
  return (
    <Dialog
      title={operationSet ? messages.edit_job_set : messages.create_job_set}
      icon={Folder}
      className={s.editorDialog}
      isOpen={isOpen}
      onClose={onClose}
      {...props}
    >
      <Suspensable>
        <OperationSetForm key={operationSet?.id} operationSet={operationSet} onClose={onClose} />
      </Suspensable>
    </Dialog>
  )
}
