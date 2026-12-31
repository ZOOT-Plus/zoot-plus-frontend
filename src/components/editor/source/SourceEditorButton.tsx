import { Button } from 'components/ui/Button'
import { SquarePen } from 'lucide-react'
import { FC, useRef, useState } from 'react'

import { useTranslation } from '../../../i18n/i18n'
import { SourceDrawer } from './SourceDrawer'
import { SourceEditor, SourceEditorProps } from './SourceEditor'

interface SourceEditorButtonProps extends SourceEditorProps {
  className?: string
}

export const SourceEditorButton: FC<SourceEditorButtonProps> = ({ className, triggerValidation, ...editorProps }) => {
  const t = useTranslation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const flushRef = useRef<() => boolean>(null)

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
      <SourceDrawer
        open={drawerOpen}
        size="clamp(50%, 28rem, 90%)"
        flush={() => flushRef.current?.() !== false}
        close={() => setDrawerOpen(false)}
      >
        <SourceEditor flushRef={flushRef} triggerValidation={triggerValidation} {...editorProps} />
      </SourceDrawer>
    </>
  )
}
