import { Alert } from 'components/ui/Dialog'
import { Button, ButtonProps } from 'components/ui/Button'
import { Callout, H4 } from 'components/ui/Display'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { Clock, History as HistoryIcon, RotateCw } from 'lucide-react'
import { first, isEqual } from 'lodash-es'
import { ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useTranslation } from '../../i18n/i18n'
import { formatRelativeTime } from '../../utils/times'
import s from './EditorControls.module.css'

export interface AutosaveOptions<T> {
  key: string
  interval: number
  limit: number
  shouldSave?: (value: T, archive: Archive<T>) => boolean
  onSave?: (value: T, archive: Archive<T>) => void
}

interface Record<T> {
  /** Value */
  v: T
  /** Time */
  t: number
}

type Archive<T> = Record<T>[]

export const isChangedSinceLastSave = (value: unknown, archive: Archive<unknown>) => !isEqual(value, first(archive)?.v)

export function useAutosave<T>(
  getValue: () => T,
  { key, interval, limit, shouldSave = isChangedSinceLastSave, onSave }: AutosaveOptions<T>,
) {
  const [archive, setArchive] = useState<Archive<T>>(() => {
    const initialArchive = localStorage.getItem(key)

    if (initialArchive) {
      try {
        return JSON.parse(initialArchive)
      } catch (e) {
        console.warn(e)
      }
    }

    return []
  })

  const latestArchive = useRef(archive)

  const doSave = useCallback(
    (value: T = getValue()) => {
      // perform a deep clone to prevent value's mutation (from outside) from affecting the archive;
      // also, the JSON conversion drops excess properties (e.g. undefined) so that we can correctly
      // deep-compare it with archived values to detect changes
      value = JSON.parse(JSON.stringify(value))

      if (!shouldSave(value, latestArchive.current)) {
        return
      }

      const record: Record<T> = {
        v: value,
        t: Date.now(),
      }
      const newArchive = [record, ...(latestArchive.current || [])].slice(0, limit)

      while (newArchive.length > 0) {
        try {
          localStorage.setItem(key, JSON.stringify(newArchive))
          // Unmount can follow beforeunload before React renders the updated archive.
          latestArchive.current = newArchive
          setArchive(newArchive)
          onSave?.(value, newArchive)
          break
        } catch (e) {
          // drop oldest record in case of capacity excess
          newArchive.pop()

          if (newArchive.length === 0) {
            console.warn('Failed to save：', e)
          }
        }
      }
    },
    [limit, getValue, key, onSave, shouldSave],
  )

  const latestSave = useRef(doSave)
  useLayoutEffect(() => {
    latestSave.current = doSave
  }, [doSave])
  useEffect(() => {
    const save = () => latestSave.current()
    const timer = setInterval(save, interval)
    window.addEventListener('beforeunload', save)
    return () => {
      clearInterval(timer)
      window.removeEventListener('beforeunload', save)
      save()
    }
  }, [interval])

  return { archive }
}

interface AutosaveSheetProps<T> extends ButtonProps {
  archive: Archive<T>
  options: AutosaveOptions<T>
  itemTitle: (record: Record<T>) => ReactNode
  onRestore: (value: T) => void
}

export const AutosaveSheet = <T,>({
  archive,
  itemTitle,
  options: { interval, limit },
  onRestore,
  ...buttonProps
}: AutosaveSheetProps<T>) => {
  const t = useTranslation()
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false)
  const restoringRecord = useRef<Record<T> | undefined>(undefined)

  const formatTime = (timestamp?: number) => {
    if (!timestamp) return ''
    return formatRelativeTime(timestamp)
  }

  const handleRestore = () => {
    if (restoringRecord.current) {
      onRestore(restoringRecord.current.v)
      restoringRecord.current = undefined
    }
    setRestoreDialogOpen(false)
  }

  return (
    <>
      <Popover
        content={
          <>
            <Callout intent="primary">
              {t.components.editor.useAutosave.autosave_info({
                minutes: ~~(interval / 1000 / 60),
                limit,
              })}
            </Callout>
            <Menu className={s.archive}>
              {archive.map((record) => (
                <MenuItem
                  multiline
                  icon={Clock}
                  text={
                    <>
                      {itemTitle(record)}
                      <div className={s.savedAt}>{formatTime(record.t)}</div>
                    </>
                  }
                  key={record.t}
                  onClick={() => {
                    restoringRecord.current = record
                    setRestoreDialogOpen(true)
                  }}
                />
              ))}
            </Menu>
          </>
        }
      >
        <Button
          icon={HistoryIcon}
          text={
            archive.length
              ? t.components.editor.useAutosave.autosaved_at({
                  time: formatTime(first(archive)?.t),
                })
              : t.components.editor.useAutosave.not_saved
          }
          {...buttonProps}
        />
      </Popover>

      <Alert
        isOpen={restoreDialogOpen}
        cancelButtonText={t.components.editor.useAutosave.cancel}
        confirmButtonText={t.components.editor.useAutosave.confirm}
        icon={RotateCw}
        intent="danger"
        canOutsideClickCancel
        onCancel={() => setRestoreDialogOpen(false)}
        onConfirm={handleRestore}
      >
        <H4>{t.components.editor.useAutosave.restore_content}</H4>
        <p>{t.components.editor.useAutosave.restore_confirmation}</p>
      </Alert>
    </>
  )
}
