import * as z from 'zod'

import { i18n } from '../i18n/i18n'
import type { CopilotDocV1 } from './copilot.schema'
import schema from './copilot.schema.json'

function compile(source: typeof schema) {
  return z.fromJSONSchema(source as z.core.JSONSchema.JSONSchema) as z.ZodType<CopilotDocV1.OperationSnakeCased>
}

// 两版编辑器均允许暂缺说明，提交前会用标题补全。批量上传则校验最终文件。
const { doc } = schema.definitions
export const operationForSubmission = compile({
  ...schema,
  definitions: {
    ...schema.definitions,
    doc: { ...doc, required: doc.required.filter((field) => field !== 'details') },
  },
}).prefault({ doc: {} })
const operationForUpload = compile(schema)
export const copilotLocales = { cn: z.locales.zhCN(), en: z.locales.en() }

export function validateCopilotSchema(operation: unknown, source: 'editor' | 'upload') {
  const validator = source === 'upload' ? operationForUpload : operationForSubmission
  const result = validator.safeParse(operation, { error: copilotLocales[i18n.currentLanguage].localeError })
  if (result.success) return { data: result.data }
  return { errors: result.error.issues.map(({ path, message }) => ['data', ...path].join('/') + ' ' + message) }
}
