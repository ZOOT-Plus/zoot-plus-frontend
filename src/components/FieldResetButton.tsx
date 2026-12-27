import { Button, ButtonProps } from 'components/ui/Button'
import { X } from 'lucide-react'
import s from './FieldResetButton.module.css'

interface FieldResetButtonProps extends ButtonProps {
  disabled?: boolean
  onReset: () => void
}

export const FieldResetButton = ({ disabled, onReset, ...buttonProps }: FieldResetButtonProps) => {
  return (
    <Button small minimal disabled={disabled} className={s.reset} icon={X} onClick={() => onReset()} {...buttonProps} />
  )
}
