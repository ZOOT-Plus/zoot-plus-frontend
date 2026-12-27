import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import clsx from 'clsx'

import s from './Tabs.module.css'

export function Tabs({ large, className, ...props }: BaseTabs.Root.Props & { large?: boolean }) {
  return <BaseTabs.Root className={clsx(s.tabs, large && s.large, className)} {...props} />
}

export const TabList = BaseTabs.List
export const Tab = BaseTabs.Tab
export const TabPanel = BaseTabs.Panel
