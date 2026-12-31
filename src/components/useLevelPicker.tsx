import Fuse from 'fuse.js/basic'
import { Highlighter } from 'lucide-react'
import { useMemo } from 'react'

import { useLevels } from '../apis/level'
import { useTranslation } from '../i18n/i18n'
import { createCustomLevel, findLevelByStageName, isCustomLevel, isHardMode } from '../models/level'
import type { Level } from '../models/operation'
import { useDebouncedQuery } from '../utils/useDebouncedQuery'
import { MenuDivider, MenuItem } from './ui/Menu'
import type { SelectProps } from './ui/Select'

export const levelLabel = (level: Level) => [level.catThree, level.name].filter(Boolean).join(' ') || level.stageId

type Labels = ReturnType<typeof useTranslation>['components']['LevelSelect']
const contract = (level: Level) => /rune|crisis/.test(level.stageId)

function related(levels: Level[], selected: Level, t: Labels) {
  let label: string
  let matches: Level[]
  if (selected.catOne === '剿灭作战') {
    label = t.annihilation
    matches = levels.filter((level) => level.catOne === selected.catOne)
  } else if (contract(selected)) {
    label = t.contingency_contract
    matches = levels.filter(contract)
  } else if (selected.catTwo) {
    label = selected.catTwo
    matches = levels.filter((level) => level.catTwo === selected.catTwo)
  } else {
    label = t.related_levels
    const prefix = selected.levelId.split('/').slice(0, -1).join('/')
    matches = prefix ? levels.filter((level) => level.levelId.startsWith(prefix)) : []
  }
  return matches.length > 1 ? [{ ...createCustomLevel('header'), name: label }, ...matches] : levels
}

export function useLevelPicker(value: string | undefined, mode: 'filter' | 'editor' | 'classic') {
  const { data, isLoading, error } = useLevels()
  const { LevelSelect: t, editor2 } = useTranslation().components
  const { query, debouncedQuery, updateQuery, onOptionMouseDown, onSearchKeyDown } = useDebouncedQuery()
  const classic = mode === 'classic'
  const levels = useMemo(
    () => data.filter((level) => !isHardMode(level.stageId)).sort((a, b) => a.levelId.localeCompare(b.levelId)),
    [data],
  )
  const selected = useMemo(() => {
    if (!value) return undefined
    // Existing drafts can also contain a level ID, a name or a hard-mode stage ID.
    const match = classic ? findLevelByStageName(levels, value) : levels.find((level) => level.stageId === value)
    return match ?? createCustomLevel(value)
  }, [classic, levels, value])

  // Browsing and opening the editor don't require a full-text index.
  const search = useMemo(() => {
    let index: Fuse<Level> | undefined
    return (text: string) => {
      index ??= new Fuse(levels, {
        keys: ['name', 'catTwo', 'catThree', 'stageId', 'catOne'],
        threshold: 0.3,
      })
      return index.search(text).map(({ item }) => item)
    }
  }, [levels])
  const results = useMemo(() => {
    if (debouncedQuery.trim()) return search(debouncedQuery)
    return selected && !classic ? related(levels, selected, t) : levels
  }, [debouncedQuery, search, selected, classic, levels, t])

  const options = {
    items: levels,
    selectedItem: selected,
    itemListPredicate: () => results,
    itemsEqual: (a, b) => a.stageId === b.stageId,
    itemDisabled: (item) => item.stageId === 'header',
    resetOnQuery: true,
    query,
    onQueryChange: (text) => updateQuery(text, false),
    itemRenderer: (item, { handleClick, handleFocus, modifiers }) =>
      item.stageId === 'header' ? (
        <MenuDivider key="header" title={item.name} />
      ) : (
        <MenuItem
          key={item.stageId}
          roleStructure="listoption"
          text={levelLabel(item)}
          active={modifiers.active}
          disabled={modifiers.disabled}
          onClick={handleClick}
          onFocus={handleFocus}
          onMouseDown={onOptionMouseDown}
          selected={item === selected}
        />
      ),
    createNewItemFromQuery: createCustomLevel,
    createNewItemRenderer: (name, active, handleClick) => (
      <MenuItem
        key="create-new-item"
        roleStructure="listoption"
        icon={Highlighter}
        text={mode === 'filter' ? t.search_level({ query: name }) : editor2.LevelSelect.use_custom_level({ name })}
        active={active}
        onClick={handleClick}
        selected={!!selected && isCustomLevel(selected) && selected.stageId === name}
      />
    ),
  } satisfies Omit<SelectProps<Level>, 'onItemSelect'>

  return { options, selected, isLoading, error, onSearchKeyDown, clearQuery: () => updateQuery('', true) }
}
