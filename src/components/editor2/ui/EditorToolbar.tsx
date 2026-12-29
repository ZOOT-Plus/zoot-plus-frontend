import { Button, ButtonProps } from 'components/ui/Button'
import { Callout, H2, Tag } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuDivider, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import {
  Check,
  CircleX,
  Clock,
  Eye,
  FolderClock,
  History as HistoryIcon,
  ListFilter,
  Redo2,
  Save,
  TriangleAlert,
  Undo2,
  Upload,
} from 'lucide-react'
import clsx from 'clsx'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { FC, useRef, useState } from 'react'

import { i18n, useTranslation } from '../../../i18n/i18n'
import { formatError } from '../../../utils/error'
import { formatRelativeTime } from '../../../utils/times'
import { useCurrentSize } from '../../../utils/useCurrenSize'
import { RelativeTime } from '../../RelativeTime'
import { AppToaster } from '../../Toaster'
import { AUTO_SAVE_INTERVAL, AUTO_SAVE_LIMIT, editorArchiveAtom, editorSaveAtom } from '../core/autosave'
import { editorAtoms, historyAtom, useEdit } from '../core/editor-state'
import { useHistoryControls, useHistoryValue } from '../core/history'
import { hydrateOperation } from '../core/reconciliation'
import { getLabeledPath } from '../core/schema'
import { Settings } from './settings/Settings'
import { SourceEditorButton } from './source/SourceEditor'
import { IssuesDisplay } from './Validator'
import s from './EditorToolbar.module.css'

interface EditorToolbarProps extends SubmitButtonProps {
  subtitle?: string
}

export const EditorToolbar: FC<EditorToolbarProps> = ({ subtitle, submitAction, onSubmit }) => {
  const t = useTranslation()
  const { isLG } = useCurrentSize()
  const buttonProps = {
    minimal: true,
    className: isLG ? undefined : s.toolButton,
  } satisfies ButtonProps

  return (
    <div className={s.toolbar}>
      <Icon icon={ListFilter} />
      <div className={s.heading}>
        <H2 className={s.title}>{t.components.editor2.EditorToolbar.title}</H2>
        <Tag minimal className={s.beta} intent="warning">
          Beta
        </Tag>
        {subtitle && <span className={s.subtitle}>{subtitle}</span>}
      </div>
      <div className={s.actions}>
        <span className={s.spacer} />
        <Settings {...buttonProps} />
        <AutoSaveButton {...buttonProps} />
        <HistoryButtons {...buttonProps} />
        <ErrorVisibleButton {...buttonProps} />
        <ErrorButton {...buttonProps} />
        <SourceEditorButton {...buttonProps} />
        <span className={s.submitSpacer} />
        <SubmitButton submitAction={submitAction} onSubmit={onSubmit} />
      </div>
    </div>
  )
}

interface SubmitButtonProps extends ButtonProps {
  submitAction: string
  onSubmit: () => Promise<void | false> | false | void
}

const SubmitButton = ({ submitAction, onSubmit, className, ...buttonProps }: SubmitButtonProps) => {
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const statusResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleSubmit = async () => {
    if (submitting || status !== 'idle') return
    setSubmitting(true)
    try {
      const result = await onSubmit()
      if (result !== false) {
        setStatus('success')
      } else {
        setStatus('error')
      }
    } catch (e) {
      setStatus('error')
      console.error(e)
    } finally {
      statusResetTimer.current = setTimeout(() => {
        statusResetTimer.current = null
        setStatus('idle')
      }, 2000)
      setSubmitting(false)
    }
  }
  return (
    <Button
      large
      {...buttonProps}
      intent={status === 'success' ? 'success' : status === 'error' ? 'danger' : 'primary'}
      className={clsx(s.submit, className)}
      icon={status === 'success' ? Check : Upload}
      loading={submitting}
      text={submitAction}
      onClick={handleSubmit}
    />
  )
}

const AutoSaveButton = (buttonProps: ButtonProps) => {
  const t = useTranslation()
  const edit = useEdit()
  const archive = useAtomValue(editorArchiveAtom)
  const save = useSetAtom(editorSaveAtom)
  const setEditorState = useSetAtom(editorAtoms.editor)
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Popover
      content={
        isOpen ? (
          <>
            <Callout intent="primary" icon={null} className={s.autoSave}>
              {t.components.editor2.EditorToolbar.auto_save_interval({
                count: AUTO_SAVE_INTERVAL / 1000 / 60,
                records: archive.length,
                limit: AUTO_SAVE_LIMIT,
              })}
              <Button
                icon={Save}
                intent="primary"
                onClick={() => {
                  try {
                    save()
                  } catch (e) {
                    AppToaster.show({
                      message: i18n.components.editor2.EditorToolbar.cannot_save({
                        error: formatError(e),
                      }),
                      intent: 'danger',
                    })
                  }
                }}
              >
                {t.components.editor2.EditorToolbar.save_now}
              </Button>
            </Callout>
            <Menu className={s.archive}>
              {archive.map((record) => (
                <MenuItem
                  multiline
                  icon={Clock}
                  text={record.v.operation.doc.title || t.components.editor2.EditorToolbar.untitled}
                  label={formatRelativeTime(record.t)}
                  key={record.t}
                  onClick={() => {
                    edit(() => {
                      setEditorState({
                        ...record.v,
                        operation: hydrateOperation(record.v.operation),
                      })
                      return {
                        action: 'restore',
                        desc: i18n.actions.editor2.restore_from_autosave,
                      }
                    })
                  }}
                />
              ))}
            </Menu>
          </>
        ) : (
          <span />
        )
      }
      placement="bottom"
      onOpening={() => setIsOpen(true)}
      onClosed={() => setIsOpen(false)}
    >
      <Button {...buttonProps} icon={FolderClock} title={t.components.editor2.EditorToolbar.auto_save} />
    </Popover>
  )
}

const HistoryButtons = (buttonProps: ButtonProps) => {
  const t = useTranslation()
  const { history, canRedo, canUndo } = useHistoryValue(historyAtom)
  const { undo, redo, checkout } = useHistoryControls(historyAtom)
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <Button
        {...buttonProps}
        icon={Undo2}
        title={t.components.editor2.EditorToolbar.undo}
        disabled={!canUndo}
        onClick={undo}
      />
      <Button
        {...buttonProps}
        icon={Redo2}
        title={t.components.editor2.EditorToolbar.redo}
        disabled={!canRedo}
        onClick={redo}
      />
      <Popover
        content={
          isOpen ? (
            <Menu>
              <MenuDivider
                className={s.menuTitle}
                title={t.components.editor2.EditorToolbar.undo_history_header({
                  limit: history.limit,
                })}
              />
              {[...history.stack].reverse().map((record, reversedIndex) => {
                const index = history.stack.length - 1 - reversedIndex
                return (
                  <MenuItem
                    key={index}
                    className={clsx(index === 0 && s.initialRecord, index === history.index && s.currentRecord)}
                    text={index + 1 + '. ' + (record.action === 'init' ? t.actions.editor2.init : record.desc)}
                    labelElement={<RelativeTime className={s.timestamp} moment={record.time} />}
                    onClick={() => checkout(index)}
                  />
                )
              })}
            </Menu>
          ) : (
            <span />
          )
        }
        placement="bottom"
        onOpening={() => setIsOpen(true)}
        onClosed={() => setIsOpen(false)}
      >
        <Button
          {...buttonProps}
          icon={HistoryIcon}
          className={clsx(s.history, buttonProps.className)}
          title={t.components.editor2.EditorToolbar.undo_history}
          text={history.index + 1 + '/' + history.stack.length}
        />
      </Popover>
    </>
  )
}

const ErrorButton = (buttonProps: ButtonProps) => {
  const t = useTranslation()
  const globalErrors = useAtomValue(editorAtoms.globalErrors)
  const entityErrors = useAtomValue(editorAtoms.entityErrors)
  const globalWarnings = useAtomValue(editorAtoms.globalWarnings)
  const entityWarnings = useAtomValue(editorAtoms.entityWarnings)
  const [isOpen, setIsOpen] = useState(false)
  const allErrors = [...globalErrors, ...Object.values(entityErrors).flat()]
  const allWarnings = [...globalWarnings, ...Object.values(entityWarnings).flat()]
  return (
    <Popover
      content={
        isOpen ? (
          <>
            <MenuDivider className={s.menuTitle} title={t.components.editor2.EditorToolbar.errors_header} />
            <div className={s.issues}>
              {allErrors.length === 0 && allWarnings.length === 0 && (
                <p className={s.empty}>{t.components.editor2.EditorToolbar.no_errors}</p>
              )}
              <IssuesDisplay
                minimal
                errors={allErrors.map(({ path, message }) => (
                  <>
                    {path && <b>{getLabeledPath(t, path)}: </b>}
                    {message}
                  </>
                ))}
                warnings={allWarnings.map(({ path, message }) => (
                  <>
                    {path && <b>{getLabeledPath(t, path)}: </b>}
                    {message}
                  </>
                ))}
              />
            </div>
          </>
        ) : (
          <span />
        )
      }
      placement="bottom"
      onOpening={() => setIsOpen(true)}
      onClosed={() => setIsOpen(false)}
    >
      <Button {...buttonProps} title={t.components.editor2.EditorToolbar.errors_header}>
        <div className={s.issueCounts}>
          <Icon icon={CircleX} className={s.errorIcon} intent={allErrors.length > 0 ? 'danger' : 'none'} />
          {allErrors.length}
          <Icon icon={TriangleAlert} intent={allWarnings.length > 0 ? 'warning' : 'none'} />
          {allWarnings.length}
        </div>
      </Button>
    </Popover>
  )
}

const ErrorVisibleButton = (buttonProps: ButtonProps) => {
  const t = useTranslation()
  const [visible, setVisible] = useAtom(editorAtoms.errorsVisible)
  return (
    <Button
      {...buttonProps}
      icon={Eye}
      active={visible}
      onClick={() => setVisible(!visible)}
      title={t.components.editor2.EditorToolbar.show_errors}
    />
  )
}
