import { describe, expect, it } from 'vitest'

import { createCustomLevel } from '../../models/level'
import { prepareOperationForUpload } from './utils'

function uploadContent(fields: object) {
  const content = prepareOperationForUpload({ stage_name: '1-7', ...fields }, [createCustomLevel('1-7')])
  return JSON.parse(JSON.stringify(content))
}

describe('batch upload', () => {
  it('writes the default MAA version without inserting unrelated defaults', () => {
    const opers = [{ name: '芬' }]
    const content = uploadContent({ opers })
    expect(content.minimum_required).toBe('v6.0.0')
    expect(content.opers).toEqual(opers)
  })

  it('keeps a higher declared minimum and fields outside the schema', () => {
    const fields = { minimum_required: 'v7.0.0', actions: [{ type: 'Click', location: [1, 2] }], extra: true }
    expect(uploadContent(fields)).toMatchObject(fields)
  })

  it.each([
    [{ type: 'Click', location: [1, 2] }, 'v6.18.0-beta.3'],
    [{ type: '移动相机', distance: [0, 1], keep_kills: true }, 'v6.18.0-beta.3'],
    [{ type: 'SetUnitLocation', name: 'A', location: [1, 2] }, 'v6.18.0'],
  ] as const)('respects the protocol minimum for %o', (action, version) => {
    const content = uploadContent({ actions: [action] })
    expect(content.minimum_required).toBe(version)
    expect(content.actions).toEqual([action])
  })

  it.each([
    ['v4.0', 'v4.0.0'],
    ['', 'v6.0.0'],
    [null, 'v6.0.0'],
  ])('normalizes legacy minimum_required %j before validation', (minimum_required, expected) => {
    expect(uploadContent({ minimum_required }).minimum_required).toBe(expected)
  })

  it.each(['invalid', false, 0])(
    'rejects an invalid version %j instead of silently defaulting it',
    (minimum_required) => {
      expect(() => uploadContent({ minimum_required })).toThrow(/minimum_required/)
    },
  )

  it('keeps schema validation on nested fields and reports all issues', () => {
    expect(() => uploadContent({ opers: [{ name: 'A', skill: 4 }], actions: [{ rect: [1] }] })).toThrow(
      /data\/opers\/0\/skill.*data\/actions\/0\/rect/,
    )
  })
})
