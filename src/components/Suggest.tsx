import { useEffect, useMemo } from 'react'
import type { ControllerFieldState } from 'react-hook-form'

import { type UseDebouncedQueryParams, useDebouncedQuery } from '../utils/useDebouncedQuery'
import { FieldResetButton } from './FieldResetButton'
import { Suggest as Picker, type SuggestProps } from './ui/Select'

interface DebouncedSuggestProps<T> extends SuggestProps<T>, UseDebouncedQueryParams {
  fieldState?: ControllerFieldState
  onReset?: () => void
}

export function Suggest<T>({
  debounceTime,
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
  const { query, debouncedQuery, updateQuery, onSearchKeyDown } = useDebouncedQuery({
    query: externalQuery,
    debounceTime,
    onQueryChange,
    onDebouncedQueryChange,
  })

  useEffect(() => {
    if (fieldState && !fieldState.isTouched) updateQuery('', true)
  }, [fieldState, updateQuery])

  // Typing updates the input before the trailing search. Don't run Fuse again
  // for the previous query on that intermediate render.
  const results = useMemo(
    () => itemListPredicate?.(debouncedQuery, props.items) ?? props.items,
    [debouncedQuery, itemListPredicate, props.items],
  )

  return (
    <Picker
      {...props}
      query={query}
      onQueryChange={(value) => updateQuery(value, false)}
      selectedItem={selectedItem}
      itemListPredicate={() => results}
      inputProps={{
        onKeyDown: onSearchKeyDown,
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
