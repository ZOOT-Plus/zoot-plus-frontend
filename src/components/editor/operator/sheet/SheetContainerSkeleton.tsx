import { Divider, H3 } from 'components/ui/Display'
import { Icon, IconValue } from 'components/ui/Icon'
import { ReactNode } from 'react'
import s from './EditorSheet.module.css'

export interface SheetContainerSkeletonProps {
  title: string
  icon: IconValue
  mini?: boolean
  className?: string
  rightOptions?: ReactNode
  children?: ReactNode
}

export const SheetContainerSkeleton = ({
  title,
  icon,
  children,
  mini,
  rightOptions,
  className,
}: SheetContainerSkeletonProps) => (
  <section className={className}>
    <header className={s.header} data-mini={mini || undefined}>
      <Icon icon={icon} size={mini ? 16 : 20} />
      <H3 className={s.title}>{title}</H3>
      {rightOptions}
    </header>
    {!mini && <Divider />}
    {children}
  </section>
)
