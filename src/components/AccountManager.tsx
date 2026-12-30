import s from './account/Account.module.css'
import { Alert, Dialog } from 'components/ui/Dialog'
import { Button } from 'components/ui/Button'
import { H4 } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuDivider, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { Tab, TabList, TabPanel, Tabs } from 'components/ui/Tabs'
import { ChevronDown, LogOut, Pencil, TriangleAlert, User as UserIcon, UserPlus, UserRound } from 'lucide-react'
import { useAtom } from 'jotai'
import { ComponentType, FC, useState } from 'react'

import { LoginPanel } from 'components/account/LoginPanel'
import { authAtom } from 'store/auth'
import { useCurrentSize } from 'utils/useCurrenSize'

import { useTranslation } from '../i18n/i18n'
import { GlobalErrorBoundary, withGlobalErrorBoundary } from './GlobalErrorBoundary'
import { ReLinkRenderer } from './ReLink'
import { AppToaster } from './Toaster'
import { EditDialog } from './account/EditDialog'
import { RegisterPanel } from './account/RegisterPanel'

const AccountMenu: FC = () => {
  const t = useTranslation()
  const [authState, setAuthState] = useAtom(authAtom)
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const { isSM } = useCurrentSize()

  const handleLogout = () => {
    setAuthState({})
    AppToaster.show({
      intent: 'success',
      message: t.components.AccountManager.logout_success,
    })
  }

  return (
    <>
      <Alert
        isOpen={logoutDialogOpen}
        cancelButtonText={t.components.AccountManager.cancel}
        confirmButtonText={t.components.AccountManager.logout}
        icon={LogOut}
        intent="danger"
        canOutsideClickCancel
        onCancel={() => setLogoutDialogOpen(false)}
        onConfirm={handleLogout}
      >
        <H4>{t.components.AccountManager.logout}</H4>
        <p>{t.components.AccountManager.logout_confirm}</p>
      </Alert>

      <EditDialog isOpen={editDialogOpen} onClose={() => setEditDialogOpen(false)} />

      <Menu>
        {!authState.activated && (
          <MenuItem disabled icon={TriangleAlert} text={t.components.AccountManager.account_not_activated} />
        )}

        <ReLinkRenderer
          to={`/profile/${authState.userId}`}
          render={({ href, onClick }) => (
            <MenuItem
              icon={UserIcon}
              text={(isSM ? authState.username + ' - ' : '') + t.components.AccountManager.profile}
              href={href}
              onClick={onClick}
            />
          )}
        />
        <MenuItem
          shouldDismissPopover={false}
          icon={Pencil}
          text={t.components.AccountManager.edit_info}
          onClick={() => setEditDialogOpen(true)}
        />
        <MenuDivider />

        <MenuItem
          shouldDismissPopover={false}
          intent="danger"
          icon={LogOut}
          text={t.components.AccountManager.logout}
          onClick={() => setLogoutDialogOpen(true)}
        />
      </Menu>
    </>
  )
}

export const AccountAuthDialog: ComponentType<{
  open?: boolean
  onClose?: () => void
}> = withGlobalErrorBoundary(({ open, onClose }) => {
  const t = useTranslation()
  const [activeTab, setActiveTab] = useState('login')

  return (
    <Dialog title={t.components.AccountManager.account} icon={UserRound} isOpen={open} onClose={onClose}>
      <div className={s.auth}>
        <GlobalErrorBoundary>
          <Tabs id="account-auto-tabs" onValueChange={setActiveTab} value={activeTab}>
            <TabList>
              <Tab value="login">
                <div>
                  <Icon icon={UserIcon} />
                  <span className={s.tabText}>{t.components.AccountManager.login}</span>
                </div>
              </Tab>
              <Tab value="register">
                <div>
                  <Icon icon={UserPlus} />
                  <span className={s.tabText}>{t.components.AccountManager.register}</span>
                </div>
              </Tab>
            </TabList>
            <TabPanel value="login">
              <LoginPanel onNavigateRegisterPanel={() => setActiveTab('register')} onComplete={() => onClose?.()} />
            </TabPanel>
            <TabPanel value="register">
              <RegisterPanel onComplete={() => setActiveTab('login')} />
            </TabPanel>
          </Tabs>
        </GlobalErrorBoundary>
      </div>
    </Dialog>
  )
})

export const AccountManager: ComponentType = withGlobalErrorBoundary(() => {
  const t = useTranslation()
  const [open, setOpen] = useState(false)
  const [authState] = useAtom(authAtom)
  const shrinked = useCurrentSize().isXL

  return (
    <>
      <AccountAuthDialog open={open} onClose={() => setOpen(false)} />
      {authState.token ? (
        <Popover content={<AccountMenu />} placement="bottom-end">
          <Button
            icon={UserRound}
            aria-label={authState.username}
            text={!shrinked && <span className={s.username}>{authState.username}</span>}
            rightIcon={ChevronDown}
          />
        </Popover>
      ) : (
        <Button
          className={s.trigger}
          icon={UserRound}
          aria-label={t.components.AccountManager.login_register}
          onClick={() => setOpen(true)}
        >
          {!shrinked && t.components.AccountManager.login_register}
        </Button>
      )}
    </>
  )
})
