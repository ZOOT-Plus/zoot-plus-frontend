import { FC, useCallback, useRef } from 'react'

import { useTranslation } from '../../../../i18n/i18n'
import { SheetContainerSkeleton } from './SheetContainerSkeleton'
import { OperatorNoData } from './SheetNoneData'
import { useSheet } from './SheetProvider'
import { ProfClassificationWithFilters } from './sheetOperator/ProfClassificationWithFilters'
import { OperatorFilterProvider, useOperatorFilterProvider } from './sheetOperator/SheetOperatorFilterProvider'
import { SheetOperatorItem } from './sheetOperator/SheetOperatorItem'
import { ShowMore } from './sheetOperator/ShowMore'

export interface SheetOperatorProps {}

const SheetOperator: FC<SheetOperatorProps> = () => {
  const operatorScrollRef = useRef<HTMLDivElement>(null)

  const toTop = useCallback(() => operatorScrollRef?.current?.scrollIntoView(), [operatorScrollRef])

  const {
    operatorFiltered: { data: operatorFilteredData },
  } = useOperatorFilterProvider()

  return (
    <div className="flex h-full">
      <div className="flex-auto px-1" ref={operatorScrollRef}>
        {operatorFilteredData.length ? (
          <>
            <div
              key="operatorContainer"
              className="flex flex-wrap items-start content-start overscroll-contain relative"
            >
              {operatorFilteredData.map(({ operator, favoriteId }, index) => (
                <div className="flex items-center flex-0 w-32 h-32" key={favoriteId ?? index}>
                  <SheetOperatorItem config={operator} favoriteId={favoriteId} />
                </div>
              ))}
            </div>
            <ShowMore {...{ toTop }} />
          </>
        ) : (
          <OperatorNoData />
        )}
      </div>
      <div className="h-screen sticky top-0 sticky flex flex-col">
        <ProfClassificationWithFilters {...{ toTop }} />
      </div>
    </div>
  )
}

export const SheetOperatorContainer = (sheetOperatorProp: SheetOperatorProps) => {
  const t = useTranslation()
  const { existedOperators, isSelected } = useSheet()
  return (
    <SheetContainerSkeleton title={t.components.editor.operator.sheet.SheetOperator.select_operator} icon="person">
      <OperatorFilterProvider existedOperators={existedOperators} isSelected={isSelected}>
        <SheetOperator {...sheetOperatorProp} />
      </OperatorFilterProvider>
    </SheetContainerSkeleton>
  )
}
