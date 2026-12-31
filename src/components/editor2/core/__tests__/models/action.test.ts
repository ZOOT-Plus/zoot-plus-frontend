import { describe, expect, it } from 'vitest'

import { CopilotDocV1 } from '../../../../../models/copilot.schema'
import { updateCoordinate } from '../../../../../models/coordinates'
import { createAction } from '../../models/action'

describe('createAction', () => {
  it('assigns an ID and preserves supplied action values', () => {
    const initialValues = {
      type: CopilotDocV1.Type.Click,
      costs: 7,
      doc: 'Initial action note',
      location: [2, 3],
    }
    expect(createAction(initialValues)).toMatchObject({ ...initialValues, id: expect.any(String) })
  })

  it('defaults skill usage to ready-to-use only when no mode is supplied', () => {
    const type = CopilotDocV1.Type.SkillUsage
    const { ReadyToUse, None } = CopilotDocV1.SkillUsageType
    expect(createAction({ type })).toMatchObject({ type, skillUsage: ReadyToUse })
    const explicit = { type, skillUsage: None }
    expect(createAction(explicit)).toMatchObject({ type, skillUsage: None })
  })
})

describe('updateCoordinate', () => {
  it('writes a cleared axis as undefined and keeps the other axis', () => {
    expect(updateCoordinate([5, 7], 0, NaN, 2)).toEqual([undefined, 7])
  })

  it('omits a fully cleared tuple, including null axes from JSON imports', () => {
    expect(updateCoordinate([5], 0, NaN, 2)).toBeUndefined()
    expect(updateCoordinate([5, null], 0, NaN, 2)).toBeUndefined()
    expect(updateCoordinate([null, 5], 1, NaN, 2)).toBeUndefined()
  })

  it('normalizes an untouched null axis to undefined', () => {
    expect(updateCoordinate([null, 4], 1, 3, 2)).toStrictEqual([undefined, 3])
  })

  it('grows a tuple that is shorter than the field', () => {
    expect(updateCoordinate([2], 3, 9, 4)).toEqual([2, undefined, undefined, 9])
  })
})
