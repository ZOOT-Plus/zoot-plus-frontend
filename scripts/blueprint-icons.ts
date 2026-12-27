import { globSync, readFileSync } from 'node:fs'
import { getIconPaths, Icons, type IconName } from '@blueprintjs/icons'

// Also catch icon names stored in menus, action types and other data, not just JSX props.
export function blueprintIconPaths() {
  const names = new Set<IconName>()
  for (const file of globSync('src/**/*.{ts,tsx}', { exclude: ['**/*.test.ts', '**/generated/**'] })) {
    const source = readFileSync(file, 'utf8')
    for (const [, name] of source.matchAll(/['"]([\w-]+)['"]/g)) {
      if (Icons.isValidIconName(name)) names.add(name)
    }
  }
  return [...names].sort().map((name) => [name, getIconPaths(name, 16), getIconPaths(name, 20)])
}
