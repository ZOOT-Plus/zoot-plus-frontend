import { atom, getDefaultStore, useAtom } from 'jotai'
import { useTranslation } from 'i18n/i18n'
import { writeTextToClipboard } from 'utils/clipboard'

import { Dialog, DialogBody } from './ui/Dialog'
import { TextArea } from './ui/Forms'

const manualCopyText = atom<string | null>(null)
let latestCopyAttempt = 0

export function showManualCopy(text: string | null) {
  getDefaultStore().set(manualCopyText, text)
}

// A shared attempt counter covers both cards/viewers and JSON export. Ignore
// stale results instead of replacing a newer manual-copy dialog.
export async function copyWithManualFallback(text: string, onError: (error: unknown) => void) {
  const attempt = ++latestCopyAttempt
  const isCurrent = () => attempt === latestCopyAttempt
  showManualCopy(null)

  try {
    const result = await writeTextToClipboard(text, isCurrent)
    if (!isCurrent()) return false
    if (result === 'clipboard') return true
  } catch (error) {
    if (!isCurrent()) return false
    onError(error)
  }

  showManualCopy(text)
  return false
}

export function ManualCopyDialog() {
  const t = useTranslation().common.manual_copy
  const [text, setText] = useAtom(manualCopyText)

  return (
    <Dialog
      title={t.title}
      isOpen={text !== null}
      onClose={() => setText(null)}
      style={{ maxWidth: 'calc(100% - 32px)' }}
    >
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
