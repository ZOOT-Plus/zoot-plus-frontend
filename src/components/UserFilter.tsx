import s from './Operations.module.css'
import { Button } from 'components/ui/Button'
import { MenuItem } from 'components/ui/Menu'
import { Spinner } from 'components/ui/Display'
import { ChevronDown, User as UserIcon, UserCheck, UserRound } from 'lucide-react'
import { useAtomValue } from 'jotai'
import { MaaUserInfo } from 'zoot-plus-client'
import { FC, useEffect } from 'react'

import { useUserSearch } from '../apis/user'
import { useTranslation } from '../i18n/i18n'
import { authAtom } from '../store/auth'
import { formatError } from '../utils/error'
import { useDebouncedQuery } from '../utils/useDebouncedQuery'
import { Select } from './Select'

export type AuthorFilter = MaaUserInfo | 'me' | 'following' | undefined

interface UserFilterProps {
  value: AuthorFilter
  onChange: (value: AuthorFilter) => void
}

export const UserFilter: FC<UserFilterProps> = ({ value, onChange }) => {
  const user = typeof value === 'object' ? value : undefined
  const t = useTranslation().components.UserFilter
  const auth = useAtomValue(authAtom)
  const { query, debouncedQuery, updateQuery, onOptionMouseDown } = useDebouncedQuery({ debounceTime: 500 })
  const { data: users = [], error, isLoading, isValidating } = useUserSearch({ keyword: debouncedQuery })

  useEffect(() => {
    if (!auth.token && typeof value === 'string') onChange(undefined)
  }, [auth.token, value, onChange])

  return (
    <>
      <Select<MaaUserInfo>
        className={s.picker}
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
            selected={item.id === user?.id}
          />
        )}
        canReset={!!user}
        onItemSelect={onChange}
        noResults={
          <MenuItem
            disabled
            text={
              isLoading
                ? t.searching
                : error
                  ? t.search_failed + formatError(error)
                  : query && debouncedQuery
                    ? t.no_user_found
                    : t.enter_username
            }
          />
        }
        inputProps={{
          placeholder: t.username_placeholder,
          leftElement: isValidating ? <Spinner className={s.progress} size={16} /> : undefined,
        }}
        popoverProps={{
          minimal: true,
        }}
      >
        <Button minimal className={s.pickerButton} icon={UserIcon} rightIcon={ChevronDown}>
          {user?.userName ?? t.author}
        </Button>
      </Select>
      {!!auth.token &&
        (
          [
            ['following', UserCheck, t.only_following, t.only_following],
            ['me', UserRound, t.view_my_jobs, t.view_mine],
          ] as const
        ).map(([mode, icon, title, text]) => (
          <Button
            key={mode}
            minimal
            icon={icon}
            className={s.filterButton}
            title={title}
            active={value === mode}
            aria-pressed={value === mode}
            intent={value === mode ? 'primary' : 'none'}
            onClick={() => onChange(value === mode ? undefined : mode)}
          >
            {text}
          </Button>
        ))}
    </>
  )
}
