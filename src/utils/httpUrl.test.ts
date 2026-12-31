import { expect, it } from 'vitest'
import { httpUrl } from './httpUrl'

it.each([
  '',
  42,
  {},
  null,
  undefined,
  '//host/path',
  'javascript:alert(1)',
  'DaTa:text/html,abc',
  'https://',
  'ftp://host',
])('does not offer a video link for %s', (url) => expect(httpUrl(url)).toBeUndefined())

it('accepts only absolute HTTP(S) video links', () => {
  expect(httpUrl(' HTTPS://example.org/watch?a=1&b=2 ')).toBe('https://example.org/watch?a=1&b=2')
  expect(httpUrl('http://example.org')).toBe('http://example.org/')
})
