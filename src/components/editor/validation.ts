import { DeepPartial, UseFormSetError } from 'react-hook-form'
import * as z from 'zod'

import { CopilotDocV1 } from 'models/copilot.schema'

import { i18n } from '../../i18n/i18n'
import { validateCopilotSchema } from '../../models/copilot.schema.validator'
import { findActionType, validTypesFollowingBulletTime } from '../../models/types'

// Guard the fields rendered immediately on reset, after key normalization.
// Unlike submission, drafts allow missing fields and unfinished coordinates.
const text = z.string().nullish()
const number = z.number().nullish()
const vector = z.array(z.number().nullable()).nullish()
const performer = z.object({ name: text, role: text, skill: number, skillUsage: number, skillTimes: number })
const opers = z.array(performer).optional()
const action = performer.extend({
  type: text,
  direction: text,
  location: vector,
  distance: vector,
  rect: vector,
  begin: vector,
  end: vector,
  kills: number,
  costs: number,
  costChanges: number,
  cooling: number,
  preDelay: number,
  rearDelay: number,
  postDelay: number,
  doc: text,
})
const sourceShape = z.object({
  stageName: text,
  minimumRequired: text,
  doc: z.object({ title: text, details: text }).optional(),
  opers,
  groups: z.array(z.object({ name: text, opers })).optional(),
  actions: z.array(action).optional(),
})

// Only check the shape. Parsing into a new value would strip extension fields.
export const canRenderSource = (draft: unknown): boolean => sourceShape.validate(draft)

export function validateOperation(
  operation: DeepPartial<CopilotDocV1.OperationSnakeCased>,
  setError: UseFormSetError<CopilotDocV1.Operation>,
): boolean {
  const globalErrors: string[] = []

  const { actions, groups } = operation

  const emptyGroup = groups?.find((group) => (group?.opers?.length || 0) === 0)

  if (emptyGroup) {
    globalErrors.push(
      i18n.components.editor.validation.empty_group({
        name: emptyGroup.name || '',
      }),
    )
  }

  if (actions) {
    for (let i = 0; i < actions.length; i++) {
      const action = actions[i]

      if (action?.type === CopilotDocV1.Type.BulletTime) {
        const nextType = actions[i + 1]?.type

        if (!nextType || !validTypesFollowingBulletTime.includes(nextType)) {
          globalErrors.push(
            i18n.components.editor.validation.bullet_time_error({
              index: i + 1,
              actionType: findActionType(action.type).alternativeValue,
              validTypes: validTypesFollowingBulletTime
                .map((type) => findActionType(type).alternativeValue)
                .join(i18n.components.editor.validation.bullet_time_separator),
            }),
          )
        }
      }
    }
  }

  const { errors } = validateCopilotSchema(
    { ...operation, doc: { ...operation.doc, details: operation.doc?.details || undefined } },
    'editor',
  )
  if (errors) globalErrors.push(...errors)
  if (!globalErrors.length) return true
  setError('global' as any, { message: globalErrors.join('\n') })
  return false
}
