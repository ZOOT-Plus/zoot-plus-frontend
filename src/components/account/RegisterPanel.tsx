import s from './Account.module.css'
import { Button } from 'components/ui/Button'
import { Mail } from 'lucide-react'
import { register } from 'apis/auth'
import { FC } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { AppToaster } from 'components/Toaster'
import { formatError } from 'utils/error'
import { wrapErrorMessage } from 'utils/wrapErrorMessage'

import { useTranslation } from '../../i18n/i18n'
import {
  AuthFormEmailField,
  AuthFormPasswordField,
  AuthFormUsernameField,
  AuthRegistrationTokenField,
} from './AuthFormShared'
import { EmailCodeButton } from './EmailCodeButton'

export interface RegisterFormValues {
  email: string
  password: string
  username: string
  registrationToken: string
}

export const RegisterPanel: FC<{
  onComplete: () => void
}> = ({ onComplete }) => {
  const t = useTranslation()

  const {
    control,
    handleSubmit,
    formState: { errors, isValid, isSubmitting },
  } = useForm<RegisterFormValues>({ mode: 'onChange' })
  const email = useWatch({ control, name: 'email' })

  const onSubmit = async (val: RegisterFormValues) => {
    try {
      await wrapErrorMessage(
        (e) =>
          t.components.account.RegisterPanel.registration_failed({
            error: formatError(e),
          }),
        register({
          email: val.email,
          registrationToken: val.registrationToken,
          username: val.username,
          password: val.password,
        }),
      )
      AppToaster.show({
        intent: 'success',
        message: t.components.account.RegisterPanel.registration_success,
      })
      onComplete()
    } catch {
      // Error handled by wrapErrorMessage (toast shown), prevent isSubmitting from getting stuck
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <AuthFormEmailField register control={control} error={errors.email} field="email" />
      <div className={s.actions}>
        <EmailCodeButton purpose="register" email={email} disabled={isSubmitting} />
      </div>
      <AuthRegistrationTokenField
        register
        control={control}
        error={errors.registrationToken}
        field="registrationToken"
      />

      <AuthFormUsernameField control={control} error={errors.username} field="username" />

      <AuthFormPasswordField control={control} error={errors.password} field="password" />

      <div className={s.actions}>
        <Button
          disabled={!isValid || isSubmitting}
          intent="primary"
          loading={isSubmitting}
          type="submit"
          icon={Mail}
          className={s.submit}
        >
          {t.components.account.RegisterPanel.register}
        </Button>
      </div>
    </form>
  )
}
