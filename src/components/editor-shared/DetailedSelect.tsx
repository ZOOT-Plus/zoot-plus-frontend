import s from './DetailedSelect.module.css'
import { MenuDivider, MenuItem, MenuItemProps } from 'components/ui/Menu'
import { Icon, IconValue } from 'components/ui/Icon'
import { SelectProps } from 'components/ui/Select'
import { ReactNode } from 'react'
import { FCC } from 'types'

import { Select } from '../Select'

export type DetailedSelectItem = DetailedSelectHeader | DetailedSelectChoice
export type DetailedSelectHeader = {
  type: 'header'
  header: ReactNode | (() => ReactNode)
}

export interface DetailedSelectChoice {
  type: 'choice'
  icon?: IconValue
  title: ReactNode | (() => ReactNode)
  value: string | number
  description?: ReactNode | (() => ReactNode)
  disabled?: boolean
  menuItemProps?: Partial<MenuItemProps>
}

export const DetailedSelect: FCC<
  Omit<SelectProps<DetailedSelectItem>, 'itemRenderer' | 'onItemSelect' | 'itemDisabled'> & {
    value?: string | number
    onItemSelect: (item: DetailedSelectChoice) => void
  }
> = ({ className, items, value, onItemSelect, children, ...props }) => {
  return (
    <Select
      className={className}
      items={items}
      filterable={false}
      resetOnQuery={false}
      itemDisabled={(item) => item.type === 'header' || !!item.disabled}
      itemRenderer={(action, { handleClick, handleFocus, index, modifiers }) => {
        if (action.type === 'header') {
          return (
            <MenuDivider
              key={'header_' + index}
              title={typeof action.header === 'function' ? action.header() : action.header}
            />
          )
        }

        return (
          <MenuItem
            active={modifiers.active}
            selected={action.value === value}
            key={action.value}
            onClick={handleClick}
            onFocus={handleFocus}
            multiline
            disabled={action.disabled}
            text={
              <div className={s.choice}>
                {action.icon && <Icon icon={action.icon} className={s.icon} />}
                <div className={s.details}>
                  <div className={s.title}>{typeof action.title === 'function' ? action.title() : action.title}</div>
                  {action.description && (
                    <div className={s.description}>
                      {typeof action.description === 'function' ? action.description() : action.description}
                    </div>
                  )}
                </div>
              </div>
            }
            {...action.menuItemProps}
          />
        )
      }}
      onItemSelect={(item) => {
        if (item.type === 'choice') onItemSelect(item)
      }}
      {...props}
    >
      {children}
    </Select>
  )
}

export function isChoice(item: DetailedSelectItem): item is DetailedSelectChoice {
  return item.type === 'choice'
}
