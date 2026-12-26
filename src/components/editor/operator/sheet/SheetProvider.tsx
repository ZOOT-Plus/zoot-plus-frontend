import { FC, ReactNode, createContext, useContext } from 'react'
import { UseFieldArrayRemove } from 'react-hook-form'

import { EditorPerformerGroupProps } from '../EditorPerformerGroup'
import { EditorPerformerOperatorProps } from '../EditorPerformerOperator'
import { Group, Operator } from '../EditorSheet'

export interface SheetProviderProp {
  submitOperator: EditorPerformerOperatorProps['submit']
  submitOperators?: (operators: Operator[], fromFavorites: boolean) => void
  isSelected?: (operator: Operator, fromFavorites: boolean) => boolean
  applyFavoriteGroup?: (group: Group) => void
  existedOperators: Operator[]
  existedGroups: Group[]
  removeOperator: UseFieldArrayRemove
  submitGroup: EditorPerformerGroupProps['submit']
  removeGroup: UseFieldArrayRemove
  children: ReactNode
}

export type SheetContextValue = Omit<SheetProviderProp, 'children' | 'submitOperator' | 'submitGroup'> & {
  submitOperatorInSheet: (value: Operator) => void
  submitGroupInSheet: (value: Group) => boolean
}

const SheetContext = createContext<SheetContextValue>({} as SheetContextValue)

export const SheetProvider: FC<SheetProviderProp> = ({ children, submitGroup, submitOperator, ...restValueField }) => (
  <SheetContext.Provider
    value={{
      submitOperatorInSheet: (value) => submitOperator(value, undefined, true),
      submitGroupInSheet: (value) => submitGroup(value, undefined, true),
      ...restValueField,
    }}
  >
    {children}
  </SheetContext.Provider>
)

export const useSheet = () => useContext(SheetContext)
