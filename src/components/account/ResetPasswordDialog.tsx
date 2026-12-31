import s from './Account.module.css'
import { Button } from 'components/ui/Button'
import { Callout } from 'components/ui/Display'
import { Dialog } from 'components/ui/Dialog'
import { CircleAlert, KeyRound, Save } from 'lucide-react'
import { resetPassword } from 'apis/auth'
import { useForm, useWatch } from 'react-hook-form'

import { useTranslation } from '../../i18n/i18n'
import { formatError } from '../../utils/error'
import { GlobalErrorBoundary } from '../GlobalErrorBoundary'
import { AppToaster } from '../Toaster'
import { AuthField } from './AuthFormShared'
import { EmailCodeButton } from './EmailCodeButton'

interface ResetPasswordDialogProps {
  isOpen: boolean
  onClose: () => void
}

interface FormValues {
  email: string
  token: string
  password: string
}

export function ResetPasswordDialog({ isOpen, onClose }: ResetPasswordDialogProps) {
  const t = useTranslation().components.account.ResetPasswordDialog
  return (
    <Dialog usePortal={false} title={t.reset_password} icon={KeyRound} isOpen={isOpen} onClose={onClose}>
      <div className={s.body}>
        <GlobalErrorBoundary>
          <ResetForm onClose={onClose} />
        </GlobalErrorBoundary>
      </div>
    </Dialog>
  )
}

function ResetForm({ onClose }: Pick<ResetPasswordDialogProps, 'onClose'>) {
  const t = useTranslation().components.account.ResetPasswordDialog
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FormValues>({ mode: 'onChange' })
  const email = useWatch({ control, name: 'email' })
  const onSubmit = handleSubmit(async ({ email, token, password }) => {
    try {
      await resetPassword({ email, activeCode: token, password })
      AppToaster.show({ intent: 'success', message: t.reset_success })
      onClose()
    } catch (e) {
      setError('root', { message: formatError(e) })
    }
  })
  return (
    <form onSubmit={onSubmit}>
      {errors.root?.message && (
        <Callout intent="danger" icon={CircleAlert} title={t.error}>
          {errors.root.message}
        </Callout>
      )}
      <AuthField
        name="email"
        control={control}
        rightElement={<EmailCodeButton purpose="reset" email={email} disabled={isSubmitting} />}
      />
      <AuthField name="token" control={control} />
      <AuthField name="password" control={control} />
      <div className={s.actions}>
        <Button disabled={!isDirty} intent="primary" loading={isSubmitting} type="submit" icon={Save}>
          {t.save}
        </Button>
      </div>
    </form>
  )
}
