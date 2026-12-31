import { Mail, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'

import { sendRegistrationEmail, sendResetPasswordEmail } from 'apis/auth'
import { AppToaster } from 'components/Toaster'
import { Button } from 'components/ui/Button'
import { useTranslation } from 'i18n/i18n'
import { formatError } from 'utils/error'
import { REGEX_EMAIL } from 'utils/regexes'
import s from './Account.module.css'

interface EmailCodeButtonProps {
  purpose: 'register' | 'reset'
  email?: string
  disabled: boolean
}

export function EmailCodeButton({ purpose, email = '', disabled }: EmailCodeButtonProps) {
  const { RegisterPanel: register, ResetPasswordDialog: reset } = useTranslation().components.account
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const registering = purpose === 'register'
  const canSend = !disabled && !sending && countdown === 0 && REGEX_EMAIL.test(email)

  useEffect(() => {
    if (!countdown) return
    const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
    return () => clearTimeout(timer)
  }, [countdown])

  const send = async () => {
    if (!canSend) return
    setSending(true)
    try {
      if (registering) {
        await sendRegistrationEmail({ email })
        setCountdown(60)
      } else {
        await sendResetPasswordEmail({ email })
        setSent(true)
      }
      AppToaster.show({ intent: 'success', message: registering ? register.email_sent_success : reset.code_sent })
    } catch (e) {
      const message = registering ? register.send_failed : reset.get_code_failed
      AppToaster.show({ intent: 'danger', message: message({ error: formatError(e) }) })
    } finally {
      setSending(false)
    }
  }

  const action = { disabled: !canSend, loading: sending, onClick: send }
  return registering ? (
    <Button type="button" intent="primary" icon={Mail} className={s.submit} {...action}>
      {countdown ? register.retry_seconds({ seconds: countdown }) : register.send_verification_code}
    </Button>
  ) : (
    <Button type="button" small minimal icon={sent ? RefreshCw : Mail} {...action}>
      {sent ? reset.resend : reset.get_code}
    </Button>
  )
}
