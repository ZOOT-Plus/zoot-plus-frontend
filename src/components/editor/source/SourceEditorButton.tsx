import { Button } from 'components/ui/Button'
import { Drawer } from 'components/ui/Dialog'
import { SquarePen } from 'lucide-react'
import { FC, useRef, useState } from 'react'

import { useTranslation } from '../../../i18n/i18n'
import { SourceEditor, SourceEditorProps } from './SourceEditor'

interface SourceEditorButtonProps extends SourceEditorProps {
  className?: string
}

export const SourceEditorButton: FC<SourceEditorButtonProps> = ({ className, triggerValidation, ...editorProps }) => {
  const t = useTranslation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const flushRef = useRef<() => void>(null)

  return (
    <>
      <Button
        className={className}
        icon={SquarePen}
        text={t.components.editor.source.SourceEditorButton.edit_json}
        onClick={() => {
          // trigger validation on open
          triggerValidation()
          setDrawerOpen(true)
        }}
      />
      <Drawer
        isOpen={drawerOpen}
        size="clamp(50%, 28rem, 90%)"
        onClose={() => {
          // Escape can unmount the textarea without a blur event.
          flushRef.current?.()
          setDrawerOpen(false)
        }}
      >
        {drawerOpen && <SourceEditor flushRef={flushRef} triggerValidation={triggerValidation} {...editorProps} />}
      </Drawer>
    </>
  )
}
