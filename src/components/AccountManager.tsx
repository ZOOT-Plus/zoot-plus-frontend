import s from './account/Account.module.css'
import { Alert, Dialog } from 'components/ui/Dialog'
import { Button } from 'components/ui/Button'
import { H4 } from 'components/ui/Display'
import { Menu, MenuDivider, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { ChevronDown, LogOut, Pencil, TriangleAlert, User as UserIcon, UserRound } from 'lucide-react'
import { useAtom } from 'jotai'
import { ComponentType, FC, lazy, useState } from 'react'

import { authAtom } from 'store/auth'
import { useCurrentSize } from 'utils/useCurrenSize'

import { useTranslation } from '../i18n/i18n'
import { withGlobalErrorBoundary } from './GlobalErrorBoundary'
import { useLinkClickHandler } from 'react-router-dom'
import { AppToaster } from './Toaster'
import { Suspensable } from './Suspensable'

const AccountPanels = lazy(() => import('./account/AccountPanels'))

const AccountMenu: FC = () => {
  const t = useTranslation()
  const [authState, setAuthState] = useAtom(authAtom)
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const { isSM } = useCurrentSize()

  const profile = `/profile/${authState.userId}`
  const openProfile = useLinkClickHandler(profile)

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

      <AccountDialog edit open={editDialogOpen} onClose={() => setEditDialogOpen(false)} />

      <Menu>
        {!authState.activated && (
          <MenuItem disabled icon={TriangleAlert} text={t.components.AccountManager.account_not_activated} />
        )}

        <MenuItem
          icon={UserIcon}
          text={(isSM ? authState.username + ' - ' : '') + t.components.AccountManager.profile}
          href={profile}
          onClick={openProfile}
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

function AccountDialog({ edit = false, open, onClose }: { edit?: boolean; open: boolean; onClose: () => void }) {
  const t = useTranslation().components
  const [activeTab, setActiveTab] = useState(edit ? 'info' : 'login')

  return (
    <Dialog
      title={edit ? t.account.EditDialog.edit_account_info : t.AccountManager.account}
      icon={UserRound}
      isOpen={open}
      onClose={onClose}
    >
      <div className={edit ? s.body : s.auth}>
        <Suspensable>
          <AccountPanels edit={edit} activeTab={activeTab} onTabChange={setActiveTab} onClose={onClose} />
        </Suspensable>
      </div>
    </Dialog>
  )
}

export const AccountManager: ComponentType = withGlobalErrorBoundary(() => {
  const t = useTranslation()
  const [open, setOpen] = useState(false)
  const [authState] = useAtom(authAtom)
  const shrinked = useCurrentSize().isXL

  return (
    <>
      <AccountDialog open={open} onClose={() => setOpen(false)} />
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
