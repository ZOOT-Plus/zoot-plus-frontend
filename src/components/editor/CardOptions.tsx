import { Button, ButtonProps } from 'components/ui/Button'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { Copy, Pencil, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import { FC } from 'react'

import { useTranslation } from '../../i18n/i18n'
import s from './EditorCard.module.css'

export const CardDuplicateOption: FC<ButtonProps> = ({ className, ...props }) => {
  const t = useTranslation()

  return (
    <Button
      minimal
      icon={Copy}
      title={t.components.editor.CardOptions.duplicate}
      className={clsx(s.option, className)}
      {...props}
    />
  )
}

export const CardEditOption: FC<ButtonProps> = ({ className, ...props }) => {
  const t = useTranslation()

  return (
    <Button
      minimal
      icon={Pencil}
      title={t.components.editor.CardOptions.edit}
      className={clsx(s.option, className)}
      {...props}
    />
  )
}

export const CardDeleteOption: FC<ButtonProps> = ({ className, onClick, ...props }) => {
  const t = useTranslation()

  return (
    <Popover
      placement="right"
      content={
        <Menu className={s.optionMenu}>
          <MenuItem intent="danger" text={t.components.editor.CardOptions.delete} icon={Trash2} onClick={onClick} />
        </Menu>
      }
    >
      <Button
        minimal
        icon={Trash2}
        title={t.components.editor.CardOptions.delete}
        className={clsx(s.option, className)}
        {...props}
      />
    </Popover>
  )
}
