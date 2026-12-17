import { Button, PopoverNext } from '@blueprintjs/core'

import { useAtomValue } from 'jotai'
import { uniqWith } from 'lodash-es'
import { FC, useCallback, useEffect, useRef } from 'react'

import { OperatorBackToTop } from 'components/editor/operator/sheet/sheetOperator/toolBox/OperatorBackToTop'
import { OperatorRaritySelect } from 'components/editor/operator/sheet/sheetOperator/toolBox/OperatorRaritySelect'

import { CopilotDocV1 } from '../../../../../models/copilot.schema'
import { getOperatorConfig, identityFromInfo, matchOperatorIdentity } from '../../../../../models/operator'
import { favGroupAtom } from '../../../../../store/useFavGroups'
import { OperatorNoData } from '../../../../editor/operator/sheet/SheetNoneData'
import {
  DEFAULTPROFID,
  defaultPagination,
  useOperatorFilterProvider,
} from '../../../../editor/operator/sheet/sheetOperator/SheetOperatorFilterProvider'
import { ShowMore } from '../../../../editor/operator/sheet/sheetOperator/ShowMore'
import { FavGroupList } from './FavGroupList'
import { OperatorFilterSummary } from './OperatorFilterSummary'
import { ProfClassification } from './ProfClassification'
import { SheetOperatorItem } from './SheetOperatorItem'
import { OperatorMutipleSelect } from './toolBox/OperatorMutipleSelect'

interface SheetListProps {
  getSelection: (
    operator: CopilotDocV1.Operator,
    fromFavorites: boolean,
  ) => { selected: boolean; grouped: boolean; id?: string }
  submitOperators: (operators: CopilotDocV1.Operator[], fromFavorites: boolean) => void
  removeOperators: (ids: string[]) => void
}

export const SheetList: FC<SheetListProps> = ({ getSelection, submitOperators, removeOperators }) => {
  const operatorScrollRef = useRef<HTMLDivElement>(null)

  const toTop = useCallback(
    () =>
      operatorScrollRef?.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
        inline: 'nearest',
      }),
    [operatorScrollRef],
  )

  const {
    operatorFiltered: { data: operatorFilteredData },
    useProfFilterState: [{ selectedProf }],
    useRarityFilterState: [{ selectedRarity, reverse }],
    usePaginationFilterState: [_, setPaginationFilter],
  } = useOperatorFilterProvider()

  useEffect(() => {
    toTop()
    setPaginationFilter(defaultPagination)
  }, [reverse, selectedProf, selectedRarity, setPaginationFilter, toTop])

  const favGroups = useAtomValue(favGroupAtom)
  const fromFavorites = selectedProf[0] === DEFAULTPROFID.FAV
  const showGroups = fromFavorites && favGroups.length > 0
  const items = operatorFilteredData.map((info) => {
    const operator = fromFavorites ? getOperatorConfig(info) : identityFromInfo(info)
    return { operator, ...getSelection(operator, fromFavorites) }
  })
  const selectedIds = items.flatMap(({ id, grouped }) => (id && !grouped ? [id] : []))
  // Bulk add never replaces a chosen variant; single clicks can still update it.
  const missing = items.filter((item) => !item.id).map((item) => item.operator)

  return (
    <div className="flex flex-col h-full">
      <div className="flex h-full w-full overflow-hidden">
        <div className="grow min-w-0 overflow-auto px-1 py-4">
          <div ref={operatorScrollRef} />
          <OperatorFilterSummary />
          {operatorFilteredData.length ? (
            <>
              <div
                key="operatorContainer"
                className="grid auto-rows-auto grid-cols-[repeat(auto-fill,minmax(128px,128px))] gap-[1px]"
              >
                {items.map(({ operator, selected, grouped, id }, index) => (
                  <div className="flex items-center flex-0 w-full h-32" key={index}>
                    <SheetOperatorItem
                      operator={operator}
                      fromFavorites={fromFavorites}
                      selected={selected}
                      grouped={grouped}
                      onSelect={() => {
                        if (!fromFavorites && id) removeOperators([id])
                        else submitOperators([operator], fromFavorites)
                      }}
                    />
                  </div>
                ))}
              </div>
              <ShowMore {...{ toTop }} />
            </>
          ) : (
            !showGroups && <OperatorNoData />
          )}
          {showGroups && <FavGroupList />}
        </div>
        <div className="h-full self-start shrink-0 z-10 flex flex-col items-center justify-center">
          <PopoverNext
            content={
              <div className="min-w-52">
                <OperatorRaritySelect />
              </div>
            }
          >
            <Button minimal icon="filter-list" />
          </PopoverNext>
          <OperatorMutipleSelect
            count={items.length}
            selectedCount={selectedIds.length}
            selectAllDisabled={!missing.length}
            onSelectAll={() =>
              submitOperators(fromFavorites ? uniqWith(missing, matchOperatorIdentity) : missing, fromFavorites)
            }
            onDeselectAll={fromFavorites ? undefined : () => removeOperators(selectedIds)}
          />
          <OperatorBackToTop {...{ toTop }} />
        </div>
      </div>
      <ProfClassification />
    </div>
  )
}
