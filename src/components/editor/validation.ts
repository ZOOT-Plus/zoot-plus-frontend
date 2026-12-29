import { DeepPartial, UseFormSetError } from 'react-hook-form'

import { CopilotDocV1 } from 'models/copilot.schema'

import { i18n } from '../../i18n/i18n'
import { validateCopilotSchema } from '../../models/copilot.schema.validator'
import { findActionType, validTypesFollowingBulletTime } from '../../models/types'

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
