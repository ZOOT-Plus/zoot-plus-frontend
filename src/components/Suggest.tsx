import { useEffect } from 'react'
import type { ControllerFieldState } from 'react-hook-form'

import { type UseDebouncedQueryParams, useDebouncedQuery } from '../utils/useDebouncedQuery'
import { FieldResetButton } from './FieldResetButton'
import { Suggest as Picker, type SuggestProps } from './ui/Select'

interface DebouncedSuggestProps<T> extends SuggestProps<T>, UseDebouncedQueryParams {
  fieldState?: ControllerFieldState
  onReset?: () => void
}

export function Suggest<T>({
  debounceTime = 100,
  fieldState,
  query: externalQuery,
  onQueryChange,
  onDebouncedQueryChange,
  onReset,
  itemListPredicate,
  selectedItem,
  inputProps,
  ...props
}: DebouncedSuggestProps<T>) {
  const { query, debouncedQuery, updateQuery } = useDebouncedQuery({
    query: externalQuery,
    debounceTime,
    onQueryChange,
    onDebouncedQueryChange,
  })

  useEffect(() => {
    if (fieldState && !fieldState.isTouched) updateQuery('', true)
  }, [fieldState, updateQuery])

  return (
    <Picker
      {...props}
      query={query}
      onQueryChange={(value) => updateQuery(value, false)}
      selectedItem={selectedItem}
      itemListPredicate={itemListPredicate && ((_, items) => itemListPredicate(debouncedQuery, items))}
      inputProps={{
        rightElement: (
          <FieldResetButton
            disabled={fieldState ? !fieldState.isDirty : !(onReset && (query || selectedItem !== null))}
            onReset={() => {
              updateQuery('', true)
              onReset?.()
            }}
          />
        ),
        ...inputProps,
      }}
    />
  )
}
