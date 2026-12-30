import { Check, Clipboard } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from 'components/ui/Button'
import { Icon } from 'components/ui/Icon'
import { useTranslation } from 'i18n/i18n'
import type { ShortCodeContent } from 'models/shortCode'
import { copyShortCode } from 'services/operation'
import s from './Viewer.module.css'

export function CopyShortCodeButton(target: ShortCodeContent) {
  const t = useTranslation().components.viewer.CopyShortCodeButton
  const copying = useRef(false)
  const [successCount, setSuccessCount] = useState(0)
  const copied = successCount > 0

  useEffect(() => {
    if (!successCount) return
    const timer = setTimeout(() => setSuccessCount(0), 1800)
    return () => clearTimeout(timer)
  }, [successCount])

  const handleCopy = async () => {
    if (copying.current) return
    copying.current = true
    const success = await copyShortCode(target, { successToast: false })
    copying.current = false
    setSuccessCount((count) => (success ? count + 1 : 0))
  }

  return (
    <Button
      className={s.copyButton}
      intent={copied ? 'success' : 'primary'}
      onClick={handleCopy}
      aria-live="polite"
      aria-atomic="true"
    >
      <span aria-hidden={copied}>
        <Icon icon={Clipboard} />
        {t.copy_secret_code}
      </span>
      {copied && (
        <span key={successCount} className={s.copied}>
          <Icon icon={Check} />
          {t.copied}
        </span>
      )}
    </Button>
  )
}
