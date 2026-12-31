import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// Keep the shared control layer themeable. Business-local palettes are migrated separately.
const ui = 'src/components/ui'

it('keeps literal colors and overlay levels in the theme rather than individual control styles', () => {
  for (const path of readdirSync(ui, { recursive: true, encoding: 'utf8' })) {
    if (!path.endsWith('.module.css')) continue
    const css = readFileSync(ui + '/' + path, 'utf8').replace(/\/\*[^]*?\*\//g, '')
    expect(css, path).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(|z-index:\s*\d{2}/i)
  }
})
