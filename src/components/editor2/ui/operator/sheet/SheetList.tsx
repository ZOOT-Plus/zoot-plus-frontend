import { Button } from 'components/ui/Button'
import { Popover } from 'components/ui/Popover'
import { ListFilter } from 'lucide-react'
import { useAtomValue } from 'jotai'
import { uniqWith } from 'lodash-es'
import { FC, useCallback, useEffect, useRef } from 'react'

import { OperatorBackToTop } from 'components/editor/operator/sheet/sheetOperator/toolBox/OperatorBackToTop'
import { OperatorRaritySelect } from 'components/editor/operator/sheet/sheetOperator/toolBox/OperatorRaritySelect'

import { CopilotDocV1 } from '../../../../../models/copilot.schema'
import { matchOperatorIdentity } from '../../../../../models/operator'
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
import s from './SheetList.module.css'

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
  const items = operatorFilteredData.map((item) => ({
    ...item,
    ...getSelection(item.operator, fromFavorites),
  }))
  const selectedIds = items.flatMap(({ id, grouped }) => (id && !grouped ? [id] : []))
  // Bulk add never replaces a chosen variant; single clicks can still update it.
  const missing = items.filter((item) => !item.id).map((item) => item.operator)

  return (
    <div className={s.sheet}>
      <div className={s.body}>
        <div className={s.scroll}>
          <div ref={operatorScrollRef} />
          <OperatorFilterSummary />
          {operatorFilteredData.length ? (
            <>
              <div key="operatorContainer" className={s.grid}>
                {items.map(({ operator, selected, grouped, id, favoriteId }, index) => (
                  <div className={s.cell} key={favoriteId ?? index}>
                    <SheetOperatorItem
                      operator={operator}
                      favoriteId={favoriteId}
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
        <div className={s.tools}>
          <Popover
            content={
              <div className={s.rarity}>
                <OperatorRaritySelect />
              </div>
            }
          >
            <Button minimal icon={ListFilter} />
          </Popover>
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
