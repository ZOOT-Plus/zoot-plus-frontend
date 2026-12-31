/** Only absolute web URLs are valid author-supplied video destinations. */
export function httpUrl(value: unknown) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim())) return undefined
  try {
    return new URL(value).href
  } catch {
    return undefined
  }
}
