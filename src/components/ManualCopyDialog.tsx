import { atom, getDefaultStore, useAtom } from 'jotai'
import { useTranslation } from 'i18n/i18n'
import { writeTextToClipboard } from 'utils/clipboard'

import { Dialog, DialogBody } from './ui/Dialog'
import { TextArea } from './ui/Forms'

const manualCopyText = atom<string | null>(null)
let latestCopyAttempt = 0
let pendingCopies = 0
let latestSuccess: string | null = null

export function showManualCopy(text: string | null) {
  getDefaultStore().set(manualCopyText, text)
}

// Cards, viewers and JSON export all write to the same clipboard.
export async function copyWithManualFallback(text: string, onError: (error: unknown) => void) {
  const attempt = ++latestCopyAttempt
  const isCurrent = () => attempt === latestCopyAttempt
  pendingCopies++
  latestSuccess = null
  showManualCopy(null)

  try {
    const result = await writeTextToClipboard(text, isCurrent)
    if (!isCurrent()) {
      // A different native write finished after the latest success. We cannot
      // verify the final contents or safely overwrite the clipboard in the background.
      if (result === 'clipboard' && latestSuccess !== null && latestSuccess !== text) {
        showManualCopy(latestSuccess)
        latestSuccess = null
      }
      return false
    }
    if (result === 'clipboard') {
      latestSuccess = text
      return true
    }
  } catch (error) {
    if (!isCurrent()) return false
    onError(error)
  } finally {
    if (--pendingCopies === 0) latestSuccess = null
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
