import { Button, ButtonProps } from 'components/ui/Button'
import { useTranslation } from '../i18n/i18n'
import { X } from 'lucide-react'
import s from './FieldResetButton.module.css'

interface FieldResetButtonProps extends ButtonProps {
  disabled?: boolean
  onReset: () => void
}

export const FieldResetButton = ({ disabled, onReset, ...buttonProps }: FieldResetButtonProps) => {
  const t = useTranslation()
  return (
    <Button
      small
      minimal
      aria-label={t.components.editor.EditorResetButton.reset}
      disabled={disabled}
      className={s.reset}
      icon={X}
      onClick={() => onReset()}
      {...buttonProps}
    />
  )
}
