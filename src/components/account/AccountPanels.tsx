import s from './Account.module.css'
import { Button } from 'components/ui/Button'
import { Callout } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Tab, TabList, TabPanel, Tabs } from 'components/ui/Tabs'
import { CircleAlert, KeyRound, Save, SquarePen, User, UserPlus } from 'lucide-react'
import { updatePassword, updateUserInfo } from 'apis/auth'
import { useAtom } from 'jotai'
import { type ReactNode, useState } from 'react'
import { type FieldValues, type UseFormReturn, useForm } from 'react-hook-form'

import { AppToaster } from 'components/Toaster'

import { useTranslation } from '../../i18n/i18n'
import { authAtom } from '../../store/auth'
import { formatError } from '../../utils/error'
import { LoginPanel } from './LoginPanel'
import { RegisterPanel } from './RegisterPanel'
import { AuthField } from './AuthFormShared'
import { ResetPasswordDialog } from './ResetPasswordDialog'

interface PanelsProps {
  edit: boolean
  activeTab: string
  onTabChange: (tab: string) => void
  onClose: () => void
}

export default function AccountPanels({ edit, activeTab, onTabChange, onClose }: PanelsProps) {
  const {
    AccountManager: auth,
    account: { EditDialog: profile },
  } = useTranslation().components
  const panels = edit
    ? [
        { id: 'info', icon: SquarePen, label: profile.account_info, content: <InfoPanel onClose={onClose} /> },
        { id: 'password', icon: KeyRound, label: profile.password, content: <PasswordPanel onClose={onClose} /> },
      ]
    : [
        {
          id: 'login',
          icon: User,
          label: auth.login,
          content: <LoginPanel onNavigateRegisterPanel={() => onTabChange('register')} onComplete={onClose} />,
        },
        {
          id: 'register',
          icon: UserPlus,
          label: auth.register,
          content: <RegisterPanel onComplete={() => onTabChange('login')} />,
        },
      ]

  return (
    <Tabs onValueChange={onTabChange} value={activeTab}>
      <TabList>
        {panels.map(({ id, icon, label }) => (
          <Tab value={id} key={id}>
            <div>
              <Icon icon={icon} />
              <span className={s.tabText}>{label}</span>
            </div>
          </Tab>
        ))}
      </TabList>
      {panels.map(({ id, content }) => (
        <TabPanel key={id} value={id}>
          {content}
        </TabPanel>
      ))}
    </Tabs>
  )
}

interface EditFormProps<T extends FieldValues> {
  form: UseFormReturn<T>
  save: (values: T) => Promise<void>
  onClose: () => void
  actions?: ReactNode
  children: ReactNode
}

function EditForm<T extends FieldValues>({ form, save, onClose, actions, children }: EditFormProps<T>) {
  const t = useTranslation().components.account.EditDialog
  const { errors, isDirty, isSubmitting } = form.formState
  const submit = form.handleSubmit(async (values) => {
    try {
      await save(values)
      AppToaster.show({ intent: 'success', message: t.update_success })
      onClose()
    } catch (e) {
      form.setError('root', { message: formatError(e) })
    }
  })
  return (
    <form onSubmit={submit}>
      {errors.root?.message && (
        <Callout intent="danger" icon={CircleAlert} title={t.error}>
          {errors.root.message}
        </Callout>
      )}
      {children}
      <div className={s.actions}>
        {actions}
        <Button disabled={!isDirty} intent="primary" loading={isSubmitting} type="submit" icon={Save}>
          {t.save}
        </Button>
      </div>
    </form>
  )
}

function InfoPanel({ onClose }: Pick<PanelsProps, 'onClose'>) {
  const [auth, setAuth] = useAtom(authAtom)
  const form = useForm({ values: { username: auth.username ?? '' } })
  return (
    <EditForm
      form={form}
      onClose={onClose}
      save={async ({ username }) => {
        await updateUserInfo({ username })
        setAuth((current) => (current.userId === auth.userId ? { ...current, username } : current))
      }}
    >
      <AuthField control={form.control} name="username" />
    </EditForm>
  )
}

function PasswordPanel({ onClose }: Pick<PanelsProps, 'onClose'>) {
  const t = useTranslation().components.account.EditDialog
  const [resetOpen, setResetOpen] = useState(false)
  const form = useForm<{ original: string; newPassword: string; newPassword2: string }>()
  return (
    <>
      <EditForm
        form={form}
        onClose={onClose}
        save={async ({ original, newPassword }) => {
          await updatePassword({ originalPassword: original, newPassword })
        }}
        actions={
          <Button minimal className={s.reset} icon={KeyRound} onClick={() => setResetOpen(true)}>
            {t.forgot_password}
          </Button>
        }
      >
        <AuthField control={form.control} name="original" />
        <AuthField control={form.control} name="newPassword" />
        <AuthField
          control={form.control}
          name="newPassword2"
          validate={(value) => value === form.getValues('newPassword') || t.passwords_dont_match}
        />
      </EditForm>
      <ResetPasswordDialog isOpen={resetOpen} onClose={() => setResetOpen(false)} />
    </>
  )
}
