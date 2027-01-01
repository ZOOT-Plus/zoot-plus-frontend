import Fuse from 'fuse.js/basic'

import type { Level } from './operation'

export function createLevelSearch(levels: Level[]) {
  let index: Fuse<Level> | undefined

  return (text: string) => {
    const query = text.trim().toLowerCase()
    // Dash-separated stage codes are identifiers, not fuzzy titles. For example, 8-1
    // must not find JT8-2 through its internal main_08-16 identifier.
    // Retain partial codes (MT-S, 8-1 matching R8-1) for browsing.
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*-[a-z0-9]*$/.test(query)) {
      const exact: Level[] = []
      const suffix: Level[] = []
      const partial: Level[] = []
      const literalText: Level[] = []
      for (const level of levels) {
        // Main-story difficulties are displayed as suffixes, but share the code.
        const code = level.catThree.toLowerCase().split(/[（(]/, 1)[0]
        if (code === query) {
          exact.push(level)
        } else {
          const offset = code.indexOf(query)
          // Searching 8-1 should match R8-1, not the middle of 18-1.
          if (offset >= 0 && (offset === 0 || !/\d/.test(code[offset - 1]))) {
            if (code.endsWith(query)) suffix.push(level)
            else partial.push(level)
          } else if ([level.name, level.catOne, level.catTwo].some((value) => value.toLowerCase().includes(query))) {
            // Hyphenated names/categories can look like stage codes. Keep literal text
            // matches after genuine code matches, without fuzzy ID false positives.
            literalText.push(level)
          }
        }
      }
      return [...exact, ...suffix, ...partial, ...literalText]
    }

    index ??= new Fuse(levels, {
      keys: ['name', 'catTwo', 'catThree', 'stageId', 'catOne'],
      threshold: 0.3,
    })
    return index.search(text).map(({ item }) => item)
  }
}
