import { Button, ButtonProps } from 'components/ui/Button'
import { Callout, H2, Tag } from 'components/ui/Display'
import { Checkbox } from 'components/ui/Forms'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuDivider, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import {
  CircleX,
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
import { FC, useState } from 'react'

import { i18n, useTranslation } from '../../../i18n/i18n'
import { formatError } from '../../../utils/error'
import { DraftMenu } from '../../editor/useAutosave'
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

export interface EditorToolbarProps {
  submitAction: string
  onSubmit: () => Promise<boolean>
  subtitle?: string
}

export const EditorToolbar: FC<EditorToolbarProps> = ({ subtitle, submitAction, onSubmit }) => {
  const t = useTranslation()
  const [submitting, setSubmitting] = useState(false)
  const [config, setConfig] = useAtom(editorAtoms.config)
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
        <Checkbox
          inline
          className={s.keepEditing}
          checked={config.keepEditingAfterSave}
          disabled={submitting}
          label={t.components.editor2.EditorToolbar.keep_editing_after_save}
          onChange={(e) => setConfig({ keepEditingAfterSave: e.currentTarget.checked })}
        />
        <Button
          large
          className={s.submit}
          intent="primary"
          icon={Upload}
          loading={submitting}
          text={submitAction}
          onClick={async () => {
            setSubmitting(true)
            try {
              await onSubmit()
            } catch (error) {
              // The editor reports validation and API failures in a toast.
              console.error(error)
            } finally {
              setSubmitting(false)
            }
          }}
        />
      </div>
    </div>
  )
}

const AutoSaveButton = (buttonProps: ButtonProps) => {
  const t = useTranslation()
  const edit = useEdit()
  const archive = useAtomValue(editorArchiveAtom)
  const save = useSetAtom(editorSaveAtom)
  const current = useAtomValue(editorAtoms.metadata)
  return (
    <Popover
      content={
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
                  if (!save()) AppToaster.show({ message: t.components.editor2.EditorToolbar.no_changes })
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
          <DraftMenu
            archive={archive}
            lockedType={current.typeLocked ? current.type : undefined}
            describe={({ v }) => ({
              title: v.operation.doc.title || t.components.editor2.EditorToolbar.untitled,
              type: v.metadata?.type,
            })}
            onRestore={({ v }) =>
              edit((_, set) => {
                set(editorAtoms.editor, {
                  operation: hydrateOperation(v.operation),
                  metadata: {
                    ...current,
                    ...v.metadata,
                    typeLocked: current.typeLocked,
                    visibility:
                      current.visibility === 'private' ? 'private' : (v.metadata?.visibility ?? current.visibility),
                  },
                })
                return { action: 'restore', desc: i18n.actions.editor2.restore_from_autosave }
              })
            }
          />
        </>
      }
    >
      <Button {...buttonProps} icon={FolderClock} title={t.components.editor2.EditorToolbar.auto_save} />
    </Popover>
  )
}

const HistoryButtons = (buttonProps: ButtonProps) => {
  const t = useTranslation()
  const { history, canRedo, canUndo } = useHistoryValue(historyAtom)
  const { undo, redo } = useHistoryControls(historyAtom)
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
      <Popover content={<HistoryMenu />}>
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

function HistoryMenu() {
  const t = useTranslation()
  const history = useAtomValue(historyAtom)
  const { checkout } = useHistoryControls(historyAtom)
  return (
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
  )
}

const ErrorButton = (buttonProps: ButtonProps) => {
  const t = useTranslation()
  const globalErrors = useAtomValue(editorAtoms.globalErrors)
  const entityErrors = useAtomValue(editorAtoms.entityErrors)
  const globalWarnings = useAtomValue(editorAtoms.globalWarnings)
  const entityWarnings = useAtomValue(editorAtoms.entityWarnings)
  const allErrors = [...globalErrors, ...Object.values(entityErrors).flat()]
  const allWarnings = [...globalWarnings, ...Object.values(entityWarnings).flat()]
  const renderIssue = ({ path, message }: (typeof allErrors)[number]) => (
    <>
      {path && <b>{getLabeledPath(t, path)}: </b>}
      {message}
    </>
  )
  return (
    <Popover
      content={
        <>
          <MenuDivider className={s.menuTitle} title={t.components.editor2.EditorToolbar.errors_header} />
          <div className={s.issues}>
            {allErrors.length === 0 && allWarnings.length === 0 && (
              <p className={s.empty}>{t.components.editor2.EditorToolbar.no_errors}</p>
            )}
            <IssuesDisplay minimal errors={allErrors.map(renderIssue)} warnings={allWarnings.map(renderIssue)} />
          </div>
        </>
      }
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
