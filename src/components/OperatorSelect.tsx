import Fuse from 'fuse.js/basic'
import { useAtomValue } from 'jotai'
import { compact } from 'lodash-es'
import { useMemo } from 'react'

import { languageAtom, useTranslation } from '../i18n/i18n'
import { OPERATORS } from '../models/operator'
import { useDebouncedQuery } from '../utils/useDebouncedQuery'
import { OperatorAvatar } from './OperatorAvatar'
import { MenuItem } from './ui/Menu'
import { MultiSelect } from './ui/Select'
import styles from './ui/Select.module.css'

interface OperatorSelectProps {
  className?: string
  operators: string[]
  onChange: (operators: string[]) => void
}

type OperatorInfo = (typeof OPERATORS)[number]

export function OperatorSelect({ className, operators, onChange }: OperatorSelectProps) {
  const t = useTranslation()
  const language = useAtomValue(languageAtom)
  const { query, trimmedDebouncedQuery, updateQuery, onOptionMouseDown, onSearchKeyDown } = useDebouncedQuery()

  const fuse = useMemo(
    () =>
      new Fuse(OPERATORS, {
        keys: ['name', 'name_en', 'alias', 'alt_name'],
        threshold: 0.3,
      }),
    [],
  )

  const selectedItems = useMemo(
    () => compact(operators.map((name) => OPERATORS.find((item) => item.name === name))),
    [operators],
  )
  const matches = useMemo(
    () => (trimmedDebouncedQuery ? fuse.search(trimmedDebouncedQuery).map(({ item }) => item) : []),
    [fuse, trimmedDebouncedQuery],
  )
  const renderOperator = (item: OperatorInfo) => (
    <span className={styles.operator}>
      <OperatorAvatar size="large" id={item.id} rarity={item.rarity} />
      {language === 'en' ? item.name_en : item.name}
    </span>
  )

  return (
    <MultiSelect<OperatorInfo>
      className={className}
      query={query}
      onQueryChange={(value) => updateQuery(value, false)}
      items={matches}
      itemRenderer={(item, { handleClick, handleFocus, modifiers }) => (
        <MenuItem
          roleStructure="listoption"
          className={styles.operatorOption}
          key={item.id}
          text={renderOperator(item)}
          onClick={handleClick}
          onFocus={handleFocus}
          onMouseDown={onOptionMouseDown}
          active={modifiers.active}
          selected={selectedItems.includes(item)}
        />
      )}
      selectedItems={selectedItems}
      inputProps={{ 'aria-label': t.components.OperatorFilter.select_operators, onKeyDown: onSearchKeyDown }}
      noResults={
        trimmedDebouncedQuery && (
          <MenuItem roleStructure="listoption" disabled text={t.components.OperatorSelect.no_matching_operators} />
        )
      }
      resetOnSelect
      tagRenderer={renderOperator}
      tagKey={(item) => item.id}
      onItemSelect={(item) => {
        if (!operators.includes(item.name)) onChange([...operators, item.name])
      }}
      onRemove={(item) => onChange(operators.filter((name) => name !== item.name))}
      onClear={() => onChange([])}
    />
  )
}
