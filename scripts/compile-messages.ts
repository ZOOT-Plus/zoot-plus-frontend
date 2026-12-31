// Compile both languages together so a missing or mismatched parameter fails the build.
type Source = Record<string, unknown>
type Compiled = { cn: string; en: string }

function isObject(value: unknown): value is Source {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function union(names: Set<string>) {
  return (
    [...names]
      .sort()
      .map((name) => JSON.stringify(name))
      .join(' | ') || 'never'
  )
}

function compileMessage(value: unknown, path: string, plural: boolean) {
  if (!plural && typeof value === 'string' && value && !/{{|}}/.test(value)) {
    return { signature: '', code: JSON.stringify(value) }
  }

  const fields = new Set<string>(plural ? ['count'] : [])
  const tags = new Set<string>()

  function parts(text: unknown) {
    if (typeof text !== 'string' || !text) throw new Error(`${path}: expected a non-empty message`)
    const segments = text.split(/{{([^{}]*)}}/).map((part, index) => {
      if (index % 2 === 0) {
        if (/{{|}}/.test(part)) throw new Error(`${path}: unmatched braces`)
        return JSON.stringify(part)
      }

      const match = /^([a-zA-Z_]\w*)(?:\((.*)\))?$/.exec(part)
      if (!match) throw new Error(`${path}: invalid placeholder ${part}`)
      const [, name, label] = match
      if (label === undefined) {
        fields.add(name)
        return `p.${name}`
      }
      tags.add(name)
      return `rich?.${name}(${JSON.stringify(label)})`
    })
    return `[${segments.join(', ')}]`
  }

  let body: string
  if (isObject(value)) {
    if (!('other' in value)) throw new Error(`${path}: missing "other" branch`)
    body = parts(value.other)
    for (const [key, text] of Object.entries(value)) {
      if (key === 'other') continue
      if (!Number.isFinite(+key) || String(+key) !== key) throw new Error(`${path}: invalid numeric branch ${key}`)
      body = `p.count === ${key} ? ${parts(text)} : ${body}`
    }
  } else {
    body = parts(value)
  }

  for (const tag of tags) {
    if (fields.has(tag)) throw new Error(`${path}: conflicting placeholder ${tag}`)
  }
  const signature = tags.size ? `${union(fields)}, ${union(tags)}` : union(fields)
  const args = tags.size ? '(p, rich)' : 'p'
  return { signature, code: `message<${signature}>(${args} => ${body})` }
}

export function compileCatalog(source: unknown, path = ''): Compiled {
  if (!isObject(source) || !Object.keys(source).length) throw new Error(`${path}: expected a translation group`)
  if ('cn' in source || 'en' in source) {
    if (!('cn' in source && 'en' in source) || Object.keys(source).length !== 2) {
      throw new Error(`${path}: expected cn and en`)
    }
    // A numeric selector requires count in both call signatures, even if only one language uses branches.
    const plural = isObject(source.cn) || isObject(source.en)
    const cn = compileMessage(source.cn, path + '.cn', plural)
    const en = compileMessage(source.en, path + '.en', plural)
    if (cn.signature !== en.signature) {
      throw new Error(`${path}: placeholder mismatch: ${cn.signature} / ${en.signature}`)
    }
    if (cn.signature && path.startsWith('essentials.')) throw new Error(`${path}: essentials must be plain text`)
    return { cn: cn.code, en: en.code }
  }

  const entries = Object.entries(source).map(([key, child]) => {
    const name = path ? `${path}.${key}` : key
    if (key === '__proto__') throw new Error(`${name}: invalid key`)
    return { key: JSON.stringify(key), value: compileCatalog(child, name) }
  })
  const render = (language: keyof Compiled) => {
    const lines = entries.map(({ key, value }) => `${key}: ${value[language]}`).join(',\n')
    return `{\n  ${lines.replaceAll('\n', '\n  ')}\n}`
  }
  return { cn: render('cn'), en: render('en') }
}
