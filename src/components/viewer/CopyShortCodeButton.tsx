import { Clipboard } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from 'components/ui/Button'
import { Icon } from 'components/ui/Icon'
import { useTranslation } from 'i18n/i18n'
import type { ShortCodeContent } from 'models/shortCode'
import { copyShortCode } from 'services/operation'
import s from './CopyShortCodeButton.module.css'

export function CopyShortCodeButton(target: ShortCodeContent) {
  const t = useTranslation().components.viewer.CopyShortCodeButton
  const latestAttempt = useRef(0)
  const [successCount, setSuccessCount] = useState(0)
  const copied = successCount > 0

  useEffect(() => {
    if (!successCount) return
    const timer = setTimeout(() => setSuccessCount(0), 1800)
    return () => clearTimeout(timer)
  }, [successCount])

  const handleCopy = async () => {
    const attempt = ++latestAttempt.current
    const success = await copyShortCode(target, { successToast: false })
    if (attempt !== latestAttempt.current) return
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
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M4.3 10.2 8.1 14 15.8 6.1"
              pathLength="1"
              stroke="currentColor"
              strokeWidth="2.35"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {t.copied}
        </span>
      )}
    </Button>
  )
}
