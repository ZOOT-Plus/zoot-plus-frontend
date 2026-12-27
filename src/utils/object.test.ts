import { expect, it } from 'vitest'
import { snakeCaseKeysUnicode } from './object'

it('converts nested protocol keys without merging distinct custom keys', () => {
  expect(
    snakeCaseKeysUnicode({
      minimumRequired: 'v6.0.0',
      actions: [{ preDelay: 20, HTTPServer: 'A', 干员·异格: 1, '干员-异格': 2, 'a.b c': 3 }],
    }),
  ).toEqual({
    minimum_required: 'v6.0.0',
    actions: [{ pre_delay: 20, http_server: 'A', 干员·异格: 1, '干员-异格': 2, 'a.b c': 3 }],
  })
})
