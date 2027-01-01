import { atom, getDefaultStore, useAtom } from 'jotai'
import { useTranslation } from 'i18n/i18n'

import { Dialog, DialogBody } from './ui/Dialog'
import { TextArea } from './ui/Forms'

const manualCopyText = atom<string | null>(null)

export function showManualCopy(text: string | null) {
  getDefaultStore().set(manualCopyText, text)
}

export function ManualCopyDialog() {
  const t = useTranslation().common.manual_copy
  const [text, setText] = useAtom(manualCopyText)

  return (
    <Dialog title={t.title} isOpen={text !== null} onClose={() => setText(null)}>
      <DialogBody>
        <p>{t.description}</p>
        <TextArea
          fill
          large
          rows={4}
          readOnly
          value={text ?? ''}
          aria-label={t.content}
          onFocus={(event) => event.currentTarget.select()}
        />
      </DialogBody>
    </Dialog>
  )
}
