import { Icon, IconProps } from 'components/ui/Icon'
import clsx from 'clsx'
import s from './OutlinedIcon.module.css'

export const OutlinedIcon = ({
  className,
  outlined = true,
  ...iconProps
}: IconProps & {
  // default is true, set to false to disable the outline effect
  outlined?: boolean
}) => <Icon {...iconProps} className={clsx(className, (outlined ?? true) && s.outlined)} />
