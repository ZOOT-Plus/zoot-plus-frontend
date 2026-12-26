import snakeCaseKeys from 'snakecase-keys'

export function snakeCaseKeysUnicode<T extends Record<string, any>>(input: T) {
  return snakeCaseKeys(input, {
    deep: true,
    parsingOptions: {
      // 只拆分协议字段的驼峰边界，保留自定义键中的非 ASCII 字符、空格和标点。
      split: (key) =>
        key
          .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
          .replace(/([A-Z])([A-Z][a-z])/g, '$1_$2')
          .split('_'),
      locale: false,
    },
  })
}
