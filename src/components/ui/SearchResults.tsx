import { Combobox } from '@base-ui/react/combobox'
import { type ReactElement, type ReactNode, useLayoutEffect, useState } from 'react'
import styles from './Select.module.css'

// A page is taller than the 300px viewport. Measure rendered pages instead of
// assuming fixed row heights: headings, avatars and wrapped names differ.
const pageSize = 20
export const windowThreshold = pageSize * 3

export function SearchResults({
  count,
  active,
  tabStart,
  empty,
  children,
}: {
  count: number
  active: number
  tabStart: number
  empty: ReactNode
  children: (index: number) => ReactElement
}) {
  // A lazy catalogue can switch Combobox to virtualized mode on open.
  // This replaces the list node without changing the page count.
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const pages = count > windowThreshold ? Math.ceil(count / pageSize) : 0
  // null keeps a page mounted. An offscreen page stores its measured row
  // pitch; unseen pages use the standard 30px option + 4px gap.
  const [pageRows, setPageRows] = useState(() => new Map<number, number | null>([[0, null]]))
  const [focused, setFocused] = useState(-1)

  useLayoutEffect(() => {
    if (!root || !pages) return
    const observer = new IntersectionObserver(
      (entries) => {
        // Reuse the exit measurement rather than forcing layout on each keystroke.
        const updates = new Map<number, number | null>()
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          const page = Number(target.getAttribute('data-page'))
          if (isIntersecting) updates.set(page, null)
          else if (target.childElementCount && boundingClientRect.height) {
            updates.set(page, (boundingClientRect.height + 4) / target.childElementCount)
          }
        }
        setPageRows((previous) => {
          if ([...updates].every(([page, value]) => previous.get(page) === value)) return previous
          return new Map([...previous, ...updates])
        })
      },
      { root, rootMargin: '300px 0px' },
    )
    for (const page of root.children) observer.observe(page)
    return () => observer.disconnect()
  }, [root, pages])

  const render = (start: number, length: number) => Array.from({ length }, (_, i) => children(start + i))
  // Render the page above the keyboard target before scrollIntoView. Otherwise
  // replacing its estimated height can push the highlighted row out of view.
  const activePage = Math.floor(active / pageSize)
  // Tab starts at the first enabled option; never unmount the focused page.
  const pinned = [activePage, activePage - 1, Math.floor(tabStart / pageSize), focused]
  function renderPage(_: unknown, page: number) {
    const start = page * pageSize
    const size = Math.min(pageSize, count - start)
    const rowHeight = pageRows.get(page)
    const mounted = rowHeight === null || pinned.includes(page)
    return (
      <div
        key={page}
        data-page={page}
        role="presentation"
        style={mounted ? undefined : { height: size * (rowHeight ?? 34) - 4 }}
        onFocus={() => setFocused(page)}
        onBlur={() => setFocused(-1)}
      >
        {mounted && render(start, size)}
      </div>
    )
  }

  return (
    <Combobox.List ref={setRoot} className={styles.list}>
      {!count ? empty : pages ? Array.from({ length: pages }, renderPage) : render(0, count)}
    </Combobox.List>
  )
}
