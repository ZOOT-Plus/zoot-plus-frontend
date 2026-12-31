import { Callout } from 'components/ui/Display'
import { Tooltip } from 'components/ui/Popover'
import camelcaseKeys from 'camelcase-keys'
import { debounce, isEqual } from 'lodash-es'
import { FC, type Ref, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { UseFormReturn } from 'react-hook-form'

import { useTranslation } from '../../../i18n/i18n'
import { CopilotDocV1 } from '../../../models/copilot.schema'
import { useEffectEvent } from '../../../utils/react'
import { useAfterRender } from '../../../utils/useAfterRender'
import { DrawerLayout } from '../../drawer/DrawerLayout'
import { toEditableOperation, toMaaOperation } from '../converter'
import { canRenderSource } from '../validation'
import { SourceEditorHeader } from './SourceEditorHeader'
import s from './SourceEditor.module.css'

export interface SourceEditorProps {
  form: UseFormReturn<CopilotDocV1.Operation>
  triggerValidation: () => void
}

export const SourceEditor: FC<SourceEditorProps & { flushRef: Ref<() => boolean> }> = ({
  form: {
    getValues,
    reset,
    formState: { errors },
  },
  triggerValidation,
  flushRef,
}) => {
  const t = useTranslation()
  const hasValidationErrors = !!Object.keys(errors).length

  const initialText = useMemo(() => {
    try {
      const initialOperation = getValues()
      return JSON.stringify(toMaaOperation(initialOperation), null, 2)
    } catch (e) {
      console.warn(e)
      return t.components.editor.source.SourceEditor.parsing_error
    }
  }, [getValues, t])

  const { afterRender } = useAfterRender()

  const [text, setText] = useState(initialText)
  const [jsonError, setJsonError] = useState<string>()

  const apply = useEffectEvent((text: string) => {
    try {
      const json = JSON.parse(text)
      const draft = camelcaseKeys(json, { deep: true })
      if (!canRenderSource(draft)) {
        setJsonError(t.components.editor.source.SourceEditor.structure_error)
        return false
      }
      setJsonError(undefined)
      const current = getValues()
      const previous = toMaaOperation(current)
      if (isEqual(json, previous)) return true

      // Editing a title or formatting JSON must not orphan an open row editor.
      const next = toEditableOperation(draft)
      if (isEqual(json.opers, previous.opers)) next.opers = current.opers
      if (isEqual(json.groups, previous.groups)) next.groups = current.groups
      if (isEqual(json.actions, previous.actions)) next.actions = current.actions
      reset(next, { keepDefaultValues: true })
      void afterRender(triggerValidation)
      return true
    } catch (e) {
      if (e instanceof SyntaxError) {
        setJsonError(t.components.editor.source.SourceEditor.syntax_error_short)
      } else {
        console.warn(e)
        setJsonError(t.components.editor.source.SourceEditor.structure_error)
      }
      return false
    }
  })

  // Resetting a large action list on each keystroke would remount every row.
  const [sync] = useState(() => debounce(apply, 300))
  useEffect(() => () => sync.cancel(), [sync])
  useImperativeHandle(flushRef, () => () => sync.flush() !== false, [sync])

  return (
    <DrawerLayout
      title={
        <SourceEditorHeader
          text={text}
          onChange={(text) => {
            setText(text)
            sync(text)
            sync.flush()
          }}
        />
      }
    >
      <div className={s.editor}>
        <Callout intent="primary" title={t.components.editor.source.SourceEditor.json_update_notice} />
        <div className={s.validation}>
          {/* wrap in an extra div to work around a flex bug, where the children's sizes are uneven when using flex: 1.
              refer to: https://github.com/philipwalton/flexbugs#flexbug-7 */}
          <div className={s.result}>
            <Callout
              title={t.components.editor.source.SourceEditor.json_validation({
                status: jsonError ?? t.components.editor.source.SourceEditor.passed,
              })}
              intent={jsonError ? 'warning' : 'success'}
            />
          </div>
          <Tooltip
            className={s.result}
            content={t.components.editor.source.SourceEditor.see_errors_in_form}
            placement="bottom"
            disabled={!hasValidationErrors}
          >
            <Callout
              title={t.components.editor.source.SourceEditor.form_validation({
                status: jsonError
                  ? t.components.editor.source.SourceEditor.not_synced
                  : hasValidationErrors
                    ? t.components.editor.source.SourceEditor.not_passed
                    : t.components.editor.source.SourceEditor.passed,
              })}
              intent={jsonError || hasValidationErrors ? 'warning' : 'success'}
            />
          </Tooltip>
        </div>
        <textarea
          aria-label={t.components.editor.source.SourceEditorHeader.edit_json}
          spellCheck={false}
          className={s.code}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            sync(e.target.value)
          }}
          onBlur={() => sync.flush()}
        />
      </div>
    </DrawerLayout>
  )
}
