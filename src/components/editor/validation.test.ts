import { describe, expect, it, vi } from 'vitest'

import { CopilotDocV1 } from '../../models/copilot.schema'
import { toMaaOperation } from './converter'
import { validateOperation } from './validation'

describe('v1 operation validation', () => {
  it('exports the default version and allows a blank description before submission', () => {
    const operation = toMaaOperation({ stageName: '1-7', doc: { title: 'Example', details: '' } })
    expect(operation.minimum_required).toBe('v6.0.0')
    const setError = vi.fn()
    expect(validateOperation(operation, setError)).toBe(true)
    expect(setError).not.toHaveBeenCalled()
    expect(operation.doc?.details).toBe('')
  })

  it('reports editor rules and all invalid protocol fields together', () => {
    const setError = vi.fn()
    const valid = validateOperation(
      {
        stage_name: '1-7',
        doc: { title: '' },
        groups: [{ name: 'Empty', opers: [] }],
        actions: [{ type: CopilotDocV1.Type.BulletTime }],
        opers: [{ name: '', skill: 4 }],
      },
      setError,
    )
    expect(valid).toBe(false)
    expect(setError).toHaveBeenCalledTimes(1)
    const [path, { message }] = setError.mock.calls[0]
    expect(path).toBe('global')
    expect(message).toContain('Empty')
    expect(message).toContain('Action #1')
    expect(message).toContain('data/doc/title')
    expect(message).not.toContain('data/doc/details')
    expect(message).toContain('data/opers/0/name')
    expect(message).toContain('data/opers/0/skill')
  })
})
