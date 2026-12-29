import { describe, expect, it } from 'vitest'

import { CopilotDocV1 } from '../../../../models/copilot.schema'
import { validateCopilotSchema } from '../../../../models/copilot.schema.validator'
import { operationForParsing, operationForSubmission, operationForValidation } from '../schema'

describe('submission protocol', () => {
  it('allows missing details in both editors but requires them in the final upload', () => {
    const input = { stage_name: '1-7', doc: { title: 'Example' } }
    expect(operationForSubmission.parse(input).minimum_required).toBe('v6.0.0')
    expect(validateCopilotSchema(input, 'editor').errors).toBeUndefined()
    expect(validateCopilotSchema(input, 'upload').errors).toEqual([expect.stringContaining('data/doc/details')])
    expect(input).not.toHaveProperty('minimum_required')
  })
})

describe('operationForParsing', () => {
  it('applies defaults and accepts partially entered coordinates', () => {
    const operation = operationForParsing.parse({
      future_operation_field: true,
      actions: [
        {
          type: CopilotDocV1.Type.Click,
          location: [3, null],
          future_action_field: 'preserved',
        },
      ],
    })

    expect(operation).toMatchObject({
      minimum_required: 'v6.0.0',
      doc: {},
      opers: [],
      groups: [],
      actions: [
        {
          type: CopilotDocV1.Type.Click,
          location: [3, null],
          future_action_field: 'preserved',
        },
      ],
      future_operation_field: true,
    })
  })
})

describe('operationForValidation', () => {
  it('allows SkillUsage to use the default count but still rejects negative counts', () => {
    const action = { type: CopilotDocV1.Type.SkillUsage, name: '芬', skill_usage: 2 }
    const operation = { stage_name: '1-7', doc: { title: 'Example' }, opers: [{ name: '芬' }] }

    expect(operationForValidation.safeParse({ ...operation, actions: [action] }).success).toBe(true)
    expect(operationForValidation.safeParse({ ...operation, actions: [{ ...action, skill_times: -1 }] }).success).toBe(
      false,
    )
  })

  it('rejects a click action without a target', () => {
    const result = operationForValidation.safeParse({
      stage_name: 'stage-1',
      doc: { title: 'Example' },
      actions: [{ type: CopilotDocV1.Type.Click }],
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'custom' })]))
    }
  })

  it('requires named actions to reference an operator or group', () => {
    const operation = {
      stage_name: 'stage-1',
      doc: { title: 'Example' },
      groups: [{ name: 'A named group' }],
      actions: [
        {
          type: CopilotDocV1.Type.Deploy,
          name: 'A named group',
          direction: CopilotDocV1.Direction.Down,
          location: [1, 2],
        },
      ],
    }

    expect(operationForValidation.safeParse(operation).success).toBe(true)

    const invalidOperation = {
      ...operation,
      actions: [{ ...operation.actions[0], name: 'Missing from the operation' }],
    }
    const result = operationForValidation.safeParse(invalidOperation)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([expect.objectContaining({ path: ['actions', 0, 'name'] })]),
      )
    }
  })
})
