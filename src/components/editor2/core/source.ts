import { debounce, isEqual } from 'lodash-es'
import { RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ZodError } from 'zod'

import { i18n } from '../../../i18n/i18n'
import { CopilotType } from '../../../models/operation'
import { formatError } from '../../../utils/error'
import { editorAtoms, useEdit } from './editor-state'
import { inheritSkillLevelMemory } from './models/operator'
import { toEditorOperation, toMaaOperation } from './reconciliation'
import { getFormationIssues, operationForParsing, operationForValidation, ParsedOperation } from './schema'

export interface SourceEditorSubmitter {
  submit: (onSubmit: (parsed: ParsedOperation) => void) => boolean
}

export function formatSourceErrors(error: unknown): string[] {
  if (error instanceof ZodError) {
    return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
  }
  return [
    i18n.components.editor2.SourceEditor.unknown_error({
      error: formatError(error),
    }),
  ]
}

export function parseSourceText(
  text: string,
  type: CopilotType = CopilotType.PRTS,
): {
  parsed?: ParsedOperation
  errors: string[]
  warnings: string[]
} {
  let json: any
  let parsed: ParsedOperation

  try {
    json = JSON.parse(text)
  } catch (error) {
    return {
      errors: [i18n.components.editor2.SourceEditor.json_syntax_error({ error: formatError(error) })],
      warnings: [],
    }
  }

  try {
    parsed = operationForParsing.parse(json)
    const issues = getFormationIssues(parsed, type)
    if (issues.length) throw new ZodError(issues)
  } catch (error) {
    return {
      errors: formatSourceErrors(error),
      warnings: [],
    }
  }

  let warnings: string[] = []
  try {
    operationForValidation.parse(json)
  } catch (error) {
    warnings = formatSourceErrors(error)
  }

  return { parsed, errors: [], warnings }
}

export function useSourceEditorSync(workspaceRef: RefObject<SourceEditorSubmitter | null>, timeout: number) {
  const edit = useEdit()
  const [syncState, setSyncState] = useState<'idle' | 'pending' | 'failed'>('idle')
  const latestTimeoutRef = useRef(timeout)
  // 在 layout effect 中同步「已提交」的最新值：layout effect 的 setup 先于 passive effect 的 cleanup 执行，
  // 因此 cleanup 能读到本次提交后的 timeout；若在渲染期赋值，被并发渲染中断的渲染可能留下未提交的值
  useLayoutEffect(() => {
    latestTimeoutRef.current = timeout
  }, [timeout])

  const sync = useMemo(
    () =>
      debounce((): boolean => {
        if (!workspaceRef.current) {
          return false
        }
        const success = workspaceRef.current.submit((parsed) => {
          edit((get, set, skip) => {
            // 先按源码解析规则比较，避免仅打开再关闭就因导入迁移或重新分配 ID 而替换草稿。
            const current = toMaaOperation(get(editorAtoms.operation))
            if (isEqual(operationForParsing.safeParse(current).data, parsed)) return skip
            const newOperation = toEditorOperation(parsed)
            if (isEqual(current, toMaaOperation(newOperation))) return skip
            set(editorAtoms.operation, (prev) => inheritSkillLevelMemory(newOperation, prev))
            return {
              action: 'edit-json',
              desc: i18n.actions.editor2.set_json,
              squashBy: '',
            }
          })
        })
        setSyncState(success ? 'idle' : 'failed')
        return success
      }, timeout),
    [edit, timeout, workspaceRef],
  )

  useEffect(() => {
    return () => {
      // 超时被改成 0 表示用户关掉了自动同步，此时排队中的这次同步要丢弃：
      // flush 会把挂起的源码缓冲照样提交，等于关开关之后还改动作业。
      // 仍启用时保持 flush，避免离开编辑器时丢掉最后一次改动。
      if (latestTimeoutRef.current > 0) {
        sync.flush()
      } else {
        sync.cancel()
      }
    }
  }, [sync])

  useEffect(() => {
    // 上面 cancel 掉的挂起同步不会把状态推回 idle：关闭自动同步期间 syncState 会一直停在
    // 'pending'，之后仅把超时调大而没有再编辑源码时，工具栏就渲染一个卡在满圈的倒计时
    if (timeout <= 0) {
      setSyncState('idle')
    }
  }, [timeout])

  const requestSync = () => {
    if (timeout > 0) {
      setSyncState('pending')
      sync()
    }
  }

  return { sync, syncState, requestSync }
}
