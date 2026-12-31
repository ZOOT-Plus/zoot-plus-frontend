import { Button, ButtonProps } from 'components/ui/Button'
import { Callout, Card, H4, Spinner } from 'components/ui/Display'
import { FormGroup } from 'components/ui/Forms'
import { Icon } from 'components/ui/Icon'
import { Popover } from 'components/ui/Popover'
import { Ban, Braces, Check, ChevronDown, CircleAlert, SquarePen, TriangleAlert } from 'lucide-react'
import { useAtom, useStore } from 'jotai'
import { debounce, noop } from 'lodash-es'
import { FC, forwardRef, useEffect, useImperativeHandle, useReducer, useRef, useState } from 'react'

import { useTranslation } from '../../../../i18n/i18n'
import { formatError } from '../../../../utils/error'
import { SourceDrawer } from '../../../editor/source/SourceDrawer'
import { DrawerLayout } from '../../../drawer/DrawerLayout'
import { NumericInput2 } from '../../../editor-shared/NumericInput2'
import { SourceEditorToolbar } from '../../../editor/source/SourceEditorHeader'
import { AppToaster } from '../../../Toaster'
import { editorAtoms } from '../../core/editor-state'
import { toMaaOperation } from '../../core/reconciliation'
import { ParsedOperation } from '../../core/schema'
import { formatSourceErrors, parseSourceText, SourceEditorSubmitter, useSourceEditorSync } from '../../core/source'
import { IssuesDisplay } from '../Validator'
import s from './SourceEditor.module.css'

const SourceEditor = forwardRef<() => boolean>((_, ref) => {
  const t = useTranslation()
  const store = useStore()
  const [text] = useState(() => JSON.stringify(toMaaOperation(store.get(editorAtoms.operation)), null, 2))
  const [config, setConfig] = useAtom(editorAtoms.config)
  const [timeoutDraft, setTimeoutDraft] = useState<number | ''>()
  const workspaceRef = useRef<SourceEditorSubmitter>(null)
  const syncCountdownRef = useRef<() => void>(null)
  const autoSyncEnabled = config.sourceEditorSyncTimeout > 0
  const { sync, syncState, requestSync } = useSourceEditorSync(workspaceRef, config.sourceEditorSyncTimeout)

  // 输入新延迟时短暂清空或输入 0 不能取消排队中的同步。
  const commitTimeout = () => {
    if (timeoutDraft === undefined) return
    setTimeoutDraft(undefined)
    setConfig({ sourceEditorSyncTimeout: timeoutDraft === '' ? 0 : Math.max(0, timeoutDraft) })
  }

  useImperativeHandle(ref, () => () => {
    sync()
    return sync.flush() !== false
  })

  const handleChange = () => {
    if (autoSyncEnabled) {
      syncCountdownRef.current?.()
      requestSync()
    }
  }

  return (
    <SourceEditorWorkspace
      ref={workspaceRef}
      initialText={text}
      onChange={handleChange}
      toolbar={
        <Popover
          placement="bottom-start"
          onClose={commitTimeout}
          content={
            <FormGroup
              className={s.timeout}
              label={t.components.editor2.SourceEditor.auto_sync_timeout}
              helperText={t.components.editor2.SourceEditor.auto_sync_note}
            >
              <NumericInput2
                intOnly
                value={timeoutDraft ?? config.sourceEditorSyncTimeout}
                min={0}
                majorStepSize={1000}
                stepSize={100}
                wheelStepSize={100}
                onValueChange={(v) => setTimeoutDraft(Number.isNaN(v) ? '' : v)}
                onBlur={commitTimeout}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTimeout()
                }}
              />
            </FormGroup>
          }
        >
          <Button
            className={s.tool}
            icon={
              autoSyncEnabled ? (
                syncState === 'pending' ? (
                  <CountdownSpinner countdown={config.sourceEditorSyncTimeout} ref={syncCountdownRef} />
                ) : syncState === 'failed' ? (
                  <Icon intent="warning" icon={TriangleAlert} />
                ) : (
                  <Icon intent="success" icon={Check} />
                )
              ) : (
                <Icon icon={Ban} />
              )
            }
            text={t.components.editor2.SourceEditor.auto_sync}
            rightIcon={ChevronDown}
          />
        </Popover>
      }
    />
  )
})
SourceEditor.displayName = 'SourceEditor'

interface SourceEditorWorkspaceProps {
  initialText: string
  onChange: (text: string) => void
  toolbar?: React.ReactNode
}

const SourceEditorWorkspace = forwardRef<SourceEditorSubmitter, SourceEditorWorkspaceProps>(
  ({ initialText, onChange, toolbar }, ref) => {
    const t = useTranslation()
    const [text, setText] = useState(initialText)
    const store = useStore()
    const parse = () => parseSourceText(text, store.get(editorAtoms.metadata).type)
    const [{ errors, warnings }, setIssues] = useState(parse)

    useImperativeHandle(ref, () => ({
      submit: (onSubmit) => {
        const result = parse()
        setIssues(result)
        if (!result.parsed) return false
        try {
          onSubmit(result.parsed)
          return true
        } catch (e) {
          setIssues({ errors: formatSourceErrors(e), warnings: result.warnings })
          return false
        }
      },
    }))

    const handleChange = (text: string) => {
      setText(text)
      onChange(text)
    }

    return (
      <DrawerLayout
        title={
          <>
            <Icon icon={SquarePen} />
            <span className={s.title}>{t.components.editor.source.SourceEditorHeader.edit_json}</span>
            <div className={s.spacer} />
            {toolbar}
            <Button
              className={s.tool}
              icon={Braces}
              text={t.components.editor2.SourceEditor.format_json}
              onClick={() => {
                try {
                  const formatted = JSON.stringify(JSON.parse(text), null, 2)
                  handleChange(formatted)
                } catch (e) {
                  AppToaster.show({
                    intent: 'danger',
                    message: t.components.editor2.SourceEditor.json_syntax_error({ error: formatError(e) }),
                  })
                }
              }}
            />
            <SourceEditorToolbar text={text} onChange={handleChange} />
          </>
        }
      >
        <div className={s.workspace}>
          <Callout
            className={s.validation}
            title={
              errors.length || warnings.length
                ? t.components.editor2.SourceEditor.validation_failed
                : t.components.editor2.SourceEditor.validation_passed
            }
            intent={errors.length ? 'danger' : warnings.length ? 'warning' : 'success'}
          >
            {errors.length > 0 || warnings.length > 0 ? (
              <details open>
                <summary className={s.summary}>
                  {t.components.editor2.SourceEditor.error_count({
                    count: errors.length + warnings.length,
                  })}
                </summary>
                <IssuesDisplay minimal className={s.issues} errors={errors} warnings={warnings} />
              </details>
            ) : null}
          </Callout>
          <textarea
            aria-label={t.components.editor.source.SourceEditorHeader.edit_json}
            spellCheck={false}
            className={s.source}
            value={text}
            onChange={(e) => handleChange(e.target.value)}
          />
        </div>
      </DrawerLayout>
    )
  },
)
SourceEditorWorkspace.displayName = 'SourceEditorWorkspace'

// Restart the CSS animation on each keystroke without rerendering the workspace.
const CountdownSpinner = forwardRef<() => void, { countdown: number }>(({ countdown }, ref) => {
  const [revision, restart] = useReducer((n) => n + 1, 0)
  useImperativeHandle(ref, () => restart)
  return (
    <Spinner
      key={revision}
      size={16}
      className={s.countdown}
      style={{ ['--countdown' as string]: `${countdown}ms` }}
      value={1}
    />
  )
})

export function SourceEditorButton(props: ButtonProps) {
  const t = useTranslation()
  const [isOpen, setIsOpen] = useAtom(editorAtoms.sourceEditorIsOpen)
  const flush = useRef<() => boolean>(null)

  return (
    <>
      <Button
        icon={SquarePen}
        text={t.components.editor2.SourceEditor.edit_json}
        {...props}
        onClick={() => setIsOpen(true)}
      />
      <SourceDrawer
        className={s.drawer}
        size="90%"
        open={isOpen}
        flush={() => flush.current?.() !== false}
        close={() => setIsOpen(false)}
      >
        <SourceEditor ref={flush} />
      </SourceDrawer>
    </>
  )
}

const RECOVERY_VALIDATION_DELAY = 500

export const SourceEditorForRecovery: FC<{ input: string; onRecover: (parsed: ParsedOperation) => void }> = ({
  input,
  onRecover,
}) => {
  const t = useTranslation()
  const [validationState, setValidationState] = useState<'idle' | 'pending' | 'failed'>('idle')
  const workspaceRef = useRef<SourceEditorSubmitter>(null)
  const validationCountdownRef = useRef<() => void>(null)

  const [validate] = useState(() =>
    debounce(() => {
      if (workspaceRef.current) setValidationState(workspaceRef.current.submit(noop) ? 'idle' : 'failed')
    }, RECOVERY_VALIDATION_DELAY),
  )

  useEffect(() => () => validate.cancel(), [validate])

  const handleChange = () => {
    setValidationState('pending')
    validationCountdownRef.current?.()
    validate()
  }

  const submit = () => {
    if (!workspaceRef.current) return
    validate.cancel()
    if (!workspaceRef.current.submit(onRecover)) {
      setValidationState('failed')
      AppToaster.show({
        intent: 'danger',
        message: t.components.editor2.SourceEditor.recovery_submit_failed,
      })
    }
  }

  return (
    <div className={s.recovery}>
      <H4>{t.components.editor2.SourceEditor.recovery_note}</H4>
      <Card className={s.recoveryCard}>
        <SourceEditorWorkspace
          ref={workspaceRef}
          initialText={input}
          onChange={handleChange}
          toolbar={
            <Button
              className={s.tool}
              icon={
                validationState === 'pending' ? (
                  <CountdownSpinner countdown={RECOVERY_VALIDATION_DELAY} ref={validationCountdownRef} />
                ) : validationState === 'failed' ? (
                  <Icon intent="danger" icon={CircleAlert} />
                ) : (
                  <Icon intent="success" icon={Check} />
                )
              }
              intent={validationState === 'idle' ? 'success' : undefined}
              text={t.components.editor2.SourceEditor.submit}
              onClick={submit}
            />
          }
        />
      </Card>
    </div>
  )
}
