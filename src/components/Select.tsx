import clsx from 'clsx'
import { X } from 'lucide-react'

import { useTranslation } from '../i18n/i18n'
import { Button, type ButtonProps } from './ui/Button'
import { Select as Picker, type SelectProps } from './ui/Select'
import styles from './ui/Select.module.css'

interface ResettableSelectProps<T> extends SelectProps<T> {
  resetButtonProps?: ButtonProps
  canReset?: boolean
  onReset?: () => void
}

export function Select<T>({ className, canReset, onReset, resetButtonProps, ...props }: ResettableSelectProps<T>) {
  const t = useTranslation()
  return (
    <span className={clsx(styles.wrapper, className)}>
      <Picker resetOnQuery={false} {...props} />
      {(canReset ?? props.selectedItem !== undefined) && (
        <Button
          small
          minimal
          icon={X}
          aria-label={t.pages.recommendations.clear_filter({ filter: props.inputProps?.placeholder ?? '' })}
          {...resetButtonProps}
          onClick={() => onReset?.()}
        />
      )}
    </span>
  )
}
