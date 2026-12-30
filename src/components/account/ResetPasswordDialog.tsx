import s from './Account.module.css'
import { Button } from 'components/ui/Button'
import { Callout } from 'components/ui/Display'
import { Dialog } from 'components/ui/Dialog'
import { InputGroup } from 'components/ui/Forms'
import { CircleAlert, KeyRound, Save } from 'lucide-react'
import { resetPassword } from 'apis/auth'
import { FC } from 'react'
import { useForm } from 'react-hook-form'

import { useTranslation } from '../../i18n/i18n'
import { formatError } from '../../utils/error'
import { FormField } from '../FormField'
import { GlobalErrorBoundary } from '../GlobalErrorBoundary'
import { AppToaster } from '../Toaster'
import { AuthFormEmailField, AuthFormPasswordField } from './AuthFormShared'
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

export const ResetPasswordDialog: FC<ResetPasswordDialogProps> = ({ isOpen, onClose }) => {
  const t = useTranslation()

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FormValues>({ mode: 'onChange' })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await resetPassword({
        email: values.email,
        activeCode: values.token,
        password: values.password,
      })

      AppToaster.show({
        intent: 'success',
        message: t.components.account.ResetPasswordDialog.reset_success,
      })
      onClose()
    } catch (e) {
      console.warn(e)
      setError('root', { message: formatError(e) })
    }
  })

  return (
    <Dialog
      usePortal={false}
      title={t.components.account.ResetPasswordDialog.reset_password}
      icon={KeyRound}
      isOpen={isOpen}
      onClose={onClose}
    >
      <div className={s.body}>
        <GlobalErrorBoundary>
          <form onSubmit={onSubmit}>
            {errors.root?.message && (
              <Callout intent="danger" icon={CircleAlert} title={t.components.account.ResetPasswordDialog.error}>
                {errors.root.message}
              </Callout>
            )}

            <AuthFormEmailField
              field="email"
              control={control}
              error={errors.email}
              inputGroupProps={({ field }) => ({
                rightElement: <EmailCodeButton purpose="reset" email={field.value} disabled={isSubmitting} />,
              })}
            />

            <FormField
              label={t.components.account.ResetPasswordDialog.verification_code}
              field="token"
              control={control}
              error={errors.token}
              ControllerProps={{
                rules: {
                  required: t.components.account.ResetPasswordDialog.code_required,
                },
                render: ({ field: { value, ...binding } }) => (
                  <InputGroup
                    id="token"
                    value={value || ''}
                    placeholder={t.components.account.ResetPasswordDialog.enter_email_code}
                    {...binding}
                  />
                ),
              }}
            />

            <AuthFormPasswordField field="password" control={control} error={errors.password} />

            <div className={s.actions}>
              <Button
                disabled={!isDirty || isSubmitting}
                intent="primary"
                loading={isSubmitting}
                type="submit"
                icon={Save}
              >
                {t.components.account.ResetPasswordDialog.save}
              </Button>
            </div>
          </form>
        </GlobalErrorBoundary>
      </div>
    </Dialog>
  )
}
