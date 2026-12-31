import { Alert } from 'components/ui/Dialog'
import { Button, ButtonProps } from 'components/ui/Button'
import { Callout, H4 } from 'components/ui/Display'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { Clock, History as HistoryIcon, RotateCw } from 'lucide-react'
import { isEqual } from 'lodash-es'
import type { CopilotType, PublicationSettings } from 'models/operation'
import { useAtomValue, useStore } from 'jotai'
import { ReactNode, useMemo, useState } from 'react'
import { type Draft, draftArchive, useDraftTimer } from './drafts'

import { useTranslation } from '../../i18n/i18n'
import { formatRelativeTime } from '../../utils/times'
import s from './EditorControls.module.css'

export type FormDraft<T> = Draft<T> & {
  // Stored next to v, never inside the operation passed to the editor or exported to MAA.
  settings?: PublicationSettings
}

export interface AutosaveOptions<T> {
  key: string
  interval: number
  limit: number
  settings?: FormDraft<T>['settings']
  shouldSave?: (value: T, archive: FormDraft<T>[]) => boolean
  onSave?: (value: T, archive: FormDraft<T>[]) => void
}

const isChangedSinceLastSave = (value: unknown, archive: FormDraft<unknown>[]) => !isEqual(value, archive[0]?.v)

export function useAutosave<T>(
  getValue: () => T,
  { key, interval, limit, settings, shouldSave = isChangedSinceLastSave, onSave }: AutosaveOptions<T>,
) {
  const history = useMemo(() => draftArchive<FormDraft<T>>(key), [key])
  const store = useStore()
  const archive = useAtomValue(history)
  useDraftTimer(interval, () => {
    const value = getValue()
    const current = store.get(history)
    if (!shouldSave(value, current)) return
    const saved = store.set(history, [{ v: value, t: Date.now(), settings }, ...current].slice(0, limit))
    onSave?.(value, saved)
  })
  return { archive }
}

export function DraftMenu<D extends Draft<unknown>>({
  archive,
  lockedType,
  describe,
  onRestore,
}: {
  archive: D[]
  lockedType?: CopilotType
  describe: (record: D) => { title: ReactNode; type?: CopilotType }
  onRestore: (record: D) => void
}) {
  const t = useTranslation().components.CopilotTypePicker
  return (
    <Menu className={s.archive}>
      {archive.map((record) => {
        const { title, type } = describe(record)
        const disabled = !!lockedType && !!type && type !== lockedType
        return (
          <MenuItem
            key={record.t}
            multiline
            icon={Clock}
            text={
              <>
                {title}
                <div className={s.savedAt}>{disabled ? t.immutable_locked : formatRelativeTime(record.t)}</div>
              </>
            }
            disabled={disabled}
            onClick={() => onRestore(record)}
          />
        )
      })}
    </Menu>
  )
}

interface AutosaveSheetProps<T> extends ButtonProps {
  archive: FormDraft<T>[]
  options: AutosaveOptions<T>
  itemTitle: (record: Draft<T>) => ReactNode
  lockedType?: CopilotType
  onRestore: (draft: FormDraft<T>) => void
}

export const AutosaveSheet = <T,>({
  archive,
  itemTitle,
  options: { interval, limit },
  lockedType,
  onRestore,
  ...buttonProps
}: AutosaveSheetProps<T>) => {
  const t = useTranslation().components.editor.useAutosave
  const [restoring, setRestoring] = useState<FormDraft<T>>()

  return (
    <>
      <Popover
        content={
          <>
            <Callout intent="primary">
              {t.autosave_info({
                minutes: ~~(interval / 1000 / 60),
                limit,
              })}
            </Callout>
            <DraftMenu
              archive={archive}
              lockedType={lockedType}
              describe={(record) => ({ title: itemTitle(record), type: record.settings?.type })}
              onRestore={setRestoring}
            />
          </>
        }
      >
        <Button
          icon={HistoryIcon}
          text={
            archive.length
              ? t.autosaved_at({
                  time: formatRelativeTime(archive[0].t),
                })
              : t.not_saved
          }
          {...buttonProps}
        />
      </Popover>

      <Alert
        isOpen={!!restoring}
        cancelButtonText={t.cancel}
        confirmButtonText={t.confirm}
        icon={RotateCw}
        intent="danger"
        canOutsideClickCancel
        onCancel={() => setRestoring(undefined)}
        onConfirm={() => {
          if (restoring) onRestore(restoring)
          setRestoring(undefined)
        }}
      >
        <H4>{t.restore_content}</H4>
        <p>{t.restore_confirmation}</p>
      </Alert>
    </>
  )
}
