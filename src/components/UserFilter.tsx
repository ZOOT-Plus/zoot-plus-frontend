import s from './Operations.module.css'
import { Button } from 'components/ui/Button'
import { MenuItem } from 'components/ui/Menu'
import { Spinner } from 'components/ui/Display'
import { ChevronDown, User as UserIcon, UserCheck, UserRound } from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { MaaUserInfo } from 'zoot-plus-client'
import { FC, useEffect } from 'react'

import { useUserSearch } from '../apis/user'
import { useTranslation } from '../i18n/i18n'
import { authAtom } from '../store/auth'
import { formatError } from '../utils/error'
import { useDebouncedQuery } from '../utils/useDebouncedQuery'
import { Select } from './ResettableSelect'

interface UserFilterProps {
  className?: string
  user?: MaaUserInfo
  onlyFollowing?: boolean
  onChange: (user: MaaUserInfo | undefined) => void
  onOnlyFollowingChange?: (onlyFollowing: boolean) => void
}

const MYSELF: MaaUserInfo = {
  id: 'me',
  userName: '我自己',
  activated: true,
  followingCount: 0,
  fansCount: 0,
}

function isMyself(user: MaaUserInfo | undefined) {
  return user?.id === MYSELF.id
}

export const UserFilter: FC<UserFilterProps> = ({
  className,
  user,
  onlyFollowing,
  onChange,
  onOnlyFollowingChange,
}) => {
  const t = useTranslation()
  const auth = useAtomValue(authAtom)
  const { query, debouncedQuery, updateQuery, onOptionMouseDown } = useDebouncedQuery({ debounceTime: 500 })
  const { data: users = [], error, isLoading, isValidating } = useUserSearch({ keyword: debouncedQuery })

  useEffect(() => {
    // 退出登录时清空 myself
    if (isMyself(user) && !auth.token) {
      onChange(undefined)
    }
    if (onlyFollowing && !auth.token) {
      onOnlyFollowingChange?.(false)
    }
  }, [auth.token, onlyFollowing, user, onChange, onOnlyFollowingChange])

  return (
    <>
      <Select<MaaUserInfo>
        className={clsx(s.picker, className)}
        items={users}
        itemListPredicate={() => (error ? [] : users)} // 有 error 时用 noResults 显示错误信息
        query={query}
        onQueryChange={(query) => updateQuery(query, false)}
        onReset={() => onChange(undefined)}
        itemsEqual={(a, b) => a.id === b.id}
        itemRenderer={(item, { handleClick, handleFocus, modifiers }) => (
          <MenuItem
            roleStructure="listoption"
            active={modifiers.active}
            key={item.id}
            text={item.userName}
            onClick={handleClick}
            onFocus={handleFocus}
            onMouseDown={onOptionMouseDown}
            selected={item === user}
          />
        )}
        canReset={user && !isMyself(user)}
        onItemSelect={(user) => onChange(user)}
        noResults={
          <MenuItem
            disabled
            text={
              isLoading
                ? t.components.UserFilter.searching
                : error
                  ? t.components.UserFilter.search_failed + formatError(error)
                  : query && debouncedQuery
                    ? t.components.UserFilter.no_user_found
                    : t.components.UserFilter.enter_username
            }
          />
        }
        inputProps={{
          placeholder: t.components.UserFilter.username_placeholder,
          leftElement: isValidating ? <Spinner className={s.progress} size={16} /> : undefined,
        }}
        popoverProps={{
          minimal: true,
        }}
      >
        <Button minimal className={s.pickerButton} icon={UserIcon} rightIcon={ChevronDown}>
          {user && !isMyself(user) ? user.userName : t.components.UserFilter.author}
        </Button>
      </Select>
      {!!auth.token && (
        <Button
          minimal
          icon={UserCheck}
          className={s.filterButton}
          title={t.components.UserFilter.only_following}
          active={onlyFollowing}
          intent={onlyFollowing ? 'primary' : 'none'}
          onClick={() => {
            if (onlyFollowing) {
              onOnlyFollowingChange?.(false)
            } else {
              onChange(undefined)
              onOnlyFollowingChange?.(true)
            }
          }}
        >
          {t.components.UserFilter.only_following}
        </Button>
      )}
      {!!auth.token && (
        <Button
          minimal
          icon={UserRound}
          className={s.filterButton}
          title={t.components.UserFilter.view_my_jobs}
          active={isMyself(user)}
          intent={isMyself(user) ? 'primary' : 'none'}
          onClick={() => {
            if (isMyself(user)) {
              onChange(undefined)
            } else {
              onChange(MYSELF)
            }
          }}
        >
          {t.components.UserFilter.view_mine}
        </Button>
      )}
    </>
  )
}
