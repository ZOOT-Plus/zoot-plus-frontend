import { useLayoutEffect, useRef, type MouseEvent } from 'react'

// Continue keyboard navigation at the first new card, not after the entire list.
export function useAppendFocus<T extends HTMLElement>(count: number, loading = false) {
  const list = useRef<T>(null)
  const pending = useRef<{ index: number; button: HTMLButtonElement }>()

  function remember(event: MouseEvent<HTMLButtonElement>) {
    pending.current = event.detail === 0 ? { index: count, button: event.currentTarget } : undefined
  }

  useLayoutEffect(() => {
    if (!pending.current || loading) return
    const { index, button } = pending.current
    pending.current = undefined
    // A disabled or removed load button leaves focus on body. Don't take it back
    // if the user has moved elsewhere while the request was in flight.
    if (document.activeElement !== button && document.activeElement !== document.body) return
    const first = list.current?.children[index]?.querySelector<HTMLElement>('a[href], button:not(:disabled)')
    ;(first ?? button).focus()
  }, [count, loading])

  return { list, remember }
}
