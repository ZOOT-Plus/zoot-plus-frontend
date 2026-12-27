import s from './Account.module.css'
import { Button } from 'components/ui/Button'
import { Callout } from 'components/ui/Display'
import { Dialog } from 'components/ui/Dialog'
import { Icon } from 'components/ui/Icon'
import { Tab, TabList, TabPanel, Tabs } from 'components/ui/Tabs'
import { CircleAlert, KeyRound, Save, SquarePen, UserRound } from 'lucide-react'
import { updatePassword, updateUserInfo } from 'apis/auth'
import { useAtom } from 'jotai'
import { FC, useEffect, useState } from 'react'
import { FieldErrors, useForm } from 'react-hook-form'

import { AppToaster } from 'components/Toaster'

import { useTranslation } from '../../i18n/i18n'
import { authAtom } from '../../store/auth'
import { formatError } from '../../utils/error'
import { GlobalErrorBoundary } from '../GlobalErrorBoundary'
import { AuthFormPasswordField, AuthFormUsernameField } from './AuthFormShared'
import { ResetPasswordDialog } from './ResetPasswordDialog'

interface EditDialogProps {
  isOpen: boolean
  onClose: () => void
}

export const EditDialog: FC<EditDialogProps> = ({ isOpen, onClose }) => {
  const t = useTranslation()
  const [activeTab, setActiveTab] = useState('info')

  return (
    <Dialog
      title={t.components.account.EditDialog.edit_account_info}
      icon={UserRound}
      isOpen={isOpen}
      onClose={onClose}
    >
      <div className={s.body}>
        <GlobalErrorBoundary>
          <Tabs id="account-edit-tabs" onValueChange={setActiveTab} value={activeTab}>
            <TabList>
              <Tab value="info">
                <div>
                  <Icon icon={SquarePen} />
                  <span className={s.tabText}>{t.components.account.EditDialog.account_info}</span>
                </div>
              </Tab>
              <Tab value="password">
                <div>
                  <Icon icon={KeyRound} />
                  <span className={s.tabText}>{t.components.account.EditDialog.password}</span>
                </div>
              </Tab>
            </TabList>
            <TabPanel value="info">
              <InfoPanel onClose={onClose} />
            </TabPanel>
            <TabPanel value="password">
              <PasswordPanel onClose={onClose} />
            </TabPanel>
          </Tabs>
        </GlobalErrorBoundary>
      </div>
    </Dialog>
  )
}

const InfoPanel = ({ onClose }) => {
  const t = useTranslation()

  interface FormValues {
    username: string
  }

  const [auth, setAuth] = useAtom(authAtom)

  const {
    control,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: auth,
  })

  useEffect(() => {
    reset(auth)
  }, [auth, reset])

  const globalError = (errors as FieldErrors<{ global: void }>).global?.message

  const onSubmit = handleSubmit(async ({ username }) => {
    try {
      await updateUserInfo({ username })

      setAuth((current) => (current.userId === auth.userId ? { ...current, username } : current))

      AppToaster.show({
        intent: 'success',
        message: t.components.account.EditDialog.update_success,
      })
      onClose(false)
    } catch (e) {
      console.warn(e)
      setError('global' as any, { message: formatError(e) })
    }
  })

  return (
    <form>
      {globalError && (
        <Callout intent="danger" icon={CircleAlert} title={t.components.account.EditDialog.error}>
          {globalError}
        </Callout>
      )}

      <AuthFormUsernameField control={control} error={errors.username} field="username" />

      <div className={s.actions}>
        <Button
          disabled={!isDirty || isSubmitting}
          intent="primary"
          loading={isSubmitting}
          type="submit"
          icon={Save}
          onClick={(e) => {
            // manually clear the `global` error or else the submission will be blocked
            clearErrors()
            onSubmit(e)
          }}
        >
          {t.components.account.EditDialog.save}
        </Button>
      </div>
    </form>
  )
}

const PasswordPanel = ({ onClose }) => {
  const t = useTranslation()

  interface FormValues {
    original: string
    newPassword: string
    newPassword2: string
  }

  const [resetPasswordDialogOpen, setResetPasswordDialogOpen] = useState(false)

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FormValues>()

  const globalError = (errors as FieldErrors<{ global: void }>).global?.message

  const onSubmit = handleSubmit(async ({ original, newPassword, newPassword2 }) => {
    if (newPassword !== newPassword2) {
      setError('newPassword2', {
        message: t.components.account.EditDialog.passwords_dont_match,
      })
      return
    }

    try {
      await updatePassword({ originalPassword: original, newPassword })

      AppToaster.show({
        intent: 'success',
        message: t.components.account.EditDialog.update_success,
      })
      onClose(false)
    } catch (e) {
      console.warn(e)
      setError('global' as any, { message: formatError(e) })
    }
  })

  return (
    <>
      <form>
        {globalError && (
          <Callout intent="danger" icon={CircleAlert} title={t.components.account.EditDialog.error}>
            {globalError}
          </Callout>
        )}

        <AuthFormPasswordField
          label={t.components.account.EditDialog.current_password}
          field="original"
          control={control}
          error={errors.original}
        />
        <AuthFormPasswordField
          label={t.components.account.EditDialog.new_password}
          field="newPassword"
          control={control}
          error={errors.newPassword}
          autoComplete="off"
        />
        <AuthFormPasswordField
          label={t.components.account.EditDialog.confirm_new_password}
          field="newPassword2"
          control={control}
          error={errors.newPassword2}
          autoComplete="off"
        />

        <div className={s.actions}>
          <Button minimal className={s.reset} icon={KeyRound} onClick={() => setResetPasswordDialogOpen(true)}>
            {t.components.account.EditDialog.forgot_password}
          </Button>
          <Button
            disabled={!isDirty || isSubmitting}
            intent="primary"
            loading={isSubmitting}
            type="submit"
            icon={Save}
            onClick={(e) => {
              // manually clear the `global` error or else the submission will be blocked
              clearErrors()
              onSubmit(e)
            }}
          >
            {t.components.account.EditDialog.save}
          </Button>
        </div>
      </form>

      <ResetPasswordDialog isOpen={resetPasswordDialogOpen} onClose={() => setResetPasswordDialogOpen(false)} />
    </>
  )
}
