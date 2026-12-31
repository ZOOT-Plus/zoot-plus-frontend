import { atom } from 'jotai'
import { createJSONStorage } from 'jotai/utils'
import { useLayoutEffect, useRef } from 'react'

import { i18n } from '../../i18n/i18n'
import { formatError } from '../../utils/error'
import { AppToaster } from '../Toaster'

export type Draft<T> = { v: T; t: number }

// Keep both editors' existing record formats. Publish only writes that reached storage:
// even when the newest draft alone is too large, the last good archive stays usable.
export function draftArchive<D extends Draft<unknown>>(key: string) {
  const storage = createJSONStorage<D[]>()
  const entries = atom(storage.getItem(key, []))
  entries.onMount = (set) => {
    set(storage.getItem(key, []))
    return storage.subscribe?.(key, set, [])
  }
  return atom(
    (get) => get(entries),
    (_, set, records: D[]) => {
      for (;;) {
        try {
          storage.setItem(key, records)
          break
        } catch (error) {
          if (!(error instanceof DOMException && error.name === 'QuotaExceededError') || records.length <= 1) {
            throw error
          }
          records = records.slice(0, -1)
        }
      }
      set(entries, records)
      return records
    },
  )
}

export function useDraftTimer(interval: number, save: () => void) {
  const latest = useRef(save)
  useLayoutEffect(() => {
    latest.current = save
  })
  // Finish the outgoing document before the next route initializes the editor store.
  useLayoutEffect(() => {
    const flush = () => {
      try {
        latest.current()
      } catch (error) {
        AppToaster.show({
          intent: 'danger',
          message: i18n.components.editor.useAutosave.autosave_error({ error: formatError(error) }),
        })
      }
    }
    const timer = setInterval(flush, interval)
    window.addEventListener('beforeunload', flush)
    window.addEventListener('pagehide', flush)
    return () => {
      clearInterval(timer)
      window.removeEventListener('beforeunload', flush)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [interval])
}
