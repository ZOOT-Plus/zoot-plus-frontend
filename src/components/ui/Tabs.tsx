import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import clsx from 'clsx'

import s from './Tabs.module.css'

export function Tabs({ large, className, ...props }: BaseTabs.Root.Props & { large?: boolean }) {
  return <BaseTabs.Root className={clsx(s.tabs, large && s.large, className)} {...props} />
}

export function TabList(props: BaseTabs.List.Props) {
  return (
    <BaseTabs.List
      {...props}
      onKeyDown={(event) => {
        // Both axes move focus only. Leave Home and End to the browser.
        event.preventBaseUIHandler()
        const { key } = event
        const previous = key === 'ArrowLeft' || key === 'ArrowUp'
        if (!previous && key !== 'ArrowRight' && key !== 'ArrowDown') return

        const tabs = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]:not([aria-disabled="true"])'),
        )
        const index = tabs.findIndex((tab) => tab === event.target)
        if (index < 0) return
        event.preventDefault()
        const direction = previous ? -1 : 1
        tabs[(index + direction + tabs.length) % tabs.length].focus()
      }}
    />
  )
}

export function Tab(props: BaseTabs.Tab.Props) {
  // Tab and Shift+Tab still pass through the selected tab, even after arrowing to another one.
  return <BaseTabs.Tab {...props} render={(button, { active }) => <button {...button} tabIndex={active ? 0 : -1} />} />
}

export function TabPanel(props: BaseTabs.Panel.Props) {
  return <BaseTabs.Panel {...props} tabIndex={undefined} />
}
