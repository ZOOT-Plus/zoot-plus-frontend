import {
  Button,
  ButtonProps,
  Callout,
  Card,
  Classes,
  Drawer,
  DrawerSize,
  FormGroup,
  H4,
  H6,
  Icon,
  IconSize,
  PopoverNext,
  Spinner,
} from '@blueprintjs/core'

import { useAtom, useStore } from 'jotai'
import { debounce, noop } from 'lodash-es'
import { FC, forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'

import clsx from 'clsx'
import { useTranslation } from '../../../../i18n/i18n'
import { formatError } from '../../../../utils/error'
import { Confirm } from '../../../Confirm'
import { DrawerLayout } from '../../../drawer/DrawerLayout'
import { NumericInput2 } from '../../../editor/NumericInput2'
import { SourceEditorToolbar } from '../../../editor/source/SourceEditorHeader'
import { AppToaster } from '../../../Toaster'
import { editorAtoms } from '../../core/editor-state'
import { toMaaOperation } from '../../core/reconciliation'
import { ParsedOperation } from '../../core/schema'
import { formatSourceErrors, parseSourceText, SourceEditorSubmitter, useSourceEditorSync } from '../../core/source'
import { IssuesDisplay } from '../Validator'

interface SourceEditorHandle {
  requestClose: () => 'unsaved' | void
}

const SourceEditor = forwardRef<SourceEditorHandle>((_, ref) => {
  const t = useTranslation()
  const store = useStore()
  const [text] = useState(() => JSON.stringify(toMaaOperation(store.get(editorAtoms.operation)), null, 2))
  const [config, setConfig] = useAtom(editorAtoms.config)
  const [timeoutDraft, setTimeoutDraft] = useState<number | ''>()
  const workspaceRef = useRef<SourceEditorSubmitter>(null)
  const syncCountdownRef = useRef<CountdownSpinnerHandle>(null)
  const autoSyncEnabled = config.sourceEditorSyncTimeout > 0
  const { sync, syncState, requestSync } = useSourceEditorSync(workspaceRef, config.sourceEditorSyncTimeout)

  // 输入新延迟时短暂清空或输入 0 不能取消排队中的同步。
  const commitTimeout = () => {
    if (timeoutDraft === undefined) return
    setTimeoutDraft(undefined)
    setConfig({ sourceEditorSyncTimeout: timeoutDraft === '' ? 0 : Math.max(0, timeoutDraft) })
  }

  useImperativeHandle(ref, () => ({
    requestClose: () => {
      sync()
      const result = sync.flush()
      if (result === false) {
        return 'unsaved'
      }
      return undefined
    },
  }))

  const handleChange = () => {
    if (autoSyncEnabled) {
      syncCountdownRef.current?.restart()
      requestSync()
    }
  }

  return (
    <SourceEditorWorkspace
      ref={workspaceRef}
      initialText={text}
      onChange={handleChange}
      toolbar={
        <PopoverNext
          animation="minimal"
          arrow={false}
          placement="bottom-start"
          onClosing={commitTimeout}
          content={
            <FormGroup
              className="max-w-96 my-2"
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
            className="mr-4"
            icon={
              autoSyncEnabled ? (
                syncState === 'pending' ? (
                  <CountdownSpinner countdown={config.sourceEditorSyncTimeout} ref={syncCountdownRef} />
                ) : syncState === 'failed' ? (
                  <Icon intent="warning" icon="warning-sign" />
                ) : (
                  <Icon intent="success" icon="tick" />
                )
              ) : (
                <Icon icon="disable" />
              )
            }
            text={t.components.editor2.SourceEditor.auto_sync}
            endIcon="caret-down"
          />
        </PopoverNext>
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
    const [errors, setErrors] = useState<string[]>([])
    const [warnings, setWarnings] = useState<string[]>([])
    const store = useStore()

    const parse = useCallback(
      (text: string): ParsedOperation | undefined => {
        const result = parseSourceText(text, store.get(editorAtoms.metadata).type)
        setErrors(result.errors)
        setWarnings(result.warnings)
        return result.parsed
      },
      [store],
    )

    useImperativeHandle(ref, () => ({
      submit: (onSubmit) => {
        const parsed = parse(text)
        if (!parsed) return false
        try {
          onSubmit(parsed)
        } catch (e) {
          setErrors(formatSourceErrors(e))
          return false
        }
        return true
      },
    }))

    // this effect should only run once on mount to show validation errors for the initial text,
    // so we intentionally do not put anything in the dependency array
    useEffect(() => {
      parse(text)
      // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const handleChange = (text: string) => {
      setText(text)
      onChange(text)
    }

    return (
      <DrawerLayout
        title={
          <>
            <Icon icon="manually-entered-data" />
            <span className="ml-2">{t.components.editor.source.SourceEditorHeader.edit_json}</span>
            <div className="flex-1" />
            {toolbar}
            <Button
              className="mr-4"
              icon="curly-braces"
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
        <div className="px-8 py-2 flex-grow flex flex-col gap-2 bg-zinc-50 dark:bg-slate-900 dark:text-white">
          <Callout
            title={
              errors.length || warnings.length
                ? t.components.editor2.SourceEditor.validation_failed
                : t.components.editor2.SourceEditor.validation_passed
            }
            intent={errors.length ? 'danger' : warnings.length ? 'warning' : 'success'}
          >
            {errors.length > 0 || warnings.length > 0 ? (
              <details open>
                <summary className="cursor-pointer">
                  {t.components.editor2.SourceEditor.error_count({
                    count: errors.length + warnings.length,
                  })}
                </summary>
                <IssuesDisplay minimal className="!p-0" errors={errors} warnings={warnings} />
              </details>
            ) : null}
          </Callout>
          <textarea
            className="p-1 flex-grow bg-white border text-xm font-mono resize-none focus:outline focus:outline-2 focus:outline-purple-300 dark:bg-slate-900 dark:text-white"
            value={text}
            onChange={(e) => handleChange(e.target.value)}
          />
        </div>
      </DrawerLayout>
    )
  },
)
SourceEditorWorkspace.displayName = 'SourceEditorWorkspace'

interface CountdownSpinnerHandle {
  restart: () => void
}

const CountdownSpinner = memo(
  forwardRef<CountdownSpinnerHandle, { countdown: number }>(({ countdown }, ref) => {
    const [phase, setPhase] = useState<'idle' | 'active'>('idle')
    const [value, setValue] = useState(0)

    useImperativeHandle(ref, () => ({
      restart: () => {
        setPhase('idle')
        setValue(0)
      },
    }))

    useEffect(() => {
      if (value !== 1) {
        setValue(1)
        if (phase === 'idle') {
          setPhase('active')
        }
      }
    }, [phase, value])

    return (
      <Spinner
        size={IconSize.STANDARD}
        className={clsx(
          Classes.ICON,
          phase === 'idle'
            ? '[&_.bp6-spinner-head]:transition-none'
            : '[&_.bp6-spinner-head]:[transition:stroke-dashoffset_var(--countdown)_linear]',
        )}
        style={{
          ['--countdown' as string]: `${countdown}ms`,
        }}
        value={value}
      />
    )
  }),
)

interface SourceEditorButtonProps extends ButtonProps {
  className?: string
}

export const SourceEditorButton: FC<SourceEditorButtonProps> = memo(({ className, ...buttonProps }) => {
  const t = useTranslation()
  const [isOpen, setIsOpen] = useAtom(editorAtoms.sourceEditorIsOpen)
  const sourceEditorRef = useRef<SourceEditorHandle>(null)

  return (
    <>
      <Button
        className={className}
        icon="manually-entered-data"
        text={t.components.editor2.SourceEditor.edit_json}
        {...buttonProps}
        onClick={() => setIsOpen(true)}
      />
      <Confirm
        intent="danger"
        confirmButtonText={t.common.close}
        onConfirm={() => setIsOpen(false)}
        trigger={({ handleClick }) => (
          <Drawer
            className="max-w-[800px]"
            size={DrawerSize.LARGE}
            isOpen={isOpen}
            onClose={async () => {
              const result = sourceEditorRef.current?.requestClose()
              if (result === 'unsaved') {
                handleClick()
              } else {
                setIsOpen(false)
              }
            }}
          >
            {isOpen && <SourceEditor ref={sourceEditorRef} />}
          </Drawer>
        )}
      >
        <H6>{t.components.editor2.SourceEditor.unsaved_changes}</H6>
        <p>{t.components.editor2.SourceEditor.unsaved_warning}</p>
      </Confirm>
    </>
  )
})
SourceEditorButton.displayName = 'SourceEditorButton'

const RECOVERY_VALIDATION_DELAY = 500

export const SourceEditorForRecovery: FC<{ input: string; onRecover: (parsed: ParsedOperation) => void }> = ({
  input,
  onRecover,
}) => {
  const t = useTranslation()
  const [validationState, setValidationState] = useState<'idle' | 'pending' | 'failed'>('idle')
  const workspaceRef = useRef<SourceEditorSubmitter>(null)
  const validationCountdownRef = useRef<CountdownSpinnerHandle>(null)

  const validate = useMemo(
    () =>
      debounce(() => {
        if (!workspaceRef.current) {
          return
        }
        const success = workspaceRef.current.submit(noop)
        setValidationState(success ? 'idle' : 'failed')
      }, RECOVERY_VALIDATION_DELAY),
    [],
  )

  useEffect(() => {
    return () => {
      validate.flush()
    }
  }, [validate])

  const handleChange = () => {
    setValidationState('pending')
    validationCountdownRef.current?.restart()
    validate()
  }

  const submit = () => {
    if (validationState === 'pending' || !workspaceRef.current) {
      return
    }
    const success = workspaceRef.current?.submit((parsed) => {
      onRecover(parsed)
    })
    if (!success) {
      AppToaster.show({
        intent: 'danger',
        message: t.components.editor2.SourceEditor.recovery_submit_failed,
      })
    }
  }

  return (
    <div className="max-w-screen-xl h-screen mx-auto mt-4 flex flex-col">
      <H4>{t.components.editor2.SourceEditor.recovery_note}</H4>
      <Card className="!p-0 grow overflow-hidden">
        <SourceEditorWorkspace
          ref={workspaceRef}
          initialText={input}
          onChange={handleChange}
          toolbar={
            <Button
              className="mr-4"
              icon={
                validationState === 'pending' ? (
                  <CountdownSpinner countdown={RECOVERY_VALIDATION_DELAY} ref={validationCountdownRef} />
                ) : validationState === 'failed' ? (
                  <Icon intent="danger" icon="error" />
                ) : (
                  <Icon intent="success" icon="tick" />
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
