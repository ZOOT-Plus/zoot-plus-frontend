import { useAtomValue } from 'jotai'
import { Dispatch, FC, ReactNode, SetStateAction, createContext, useContext, useMemo, useState } from 'react'

import { CopilotDocV1 } from 'models/copilot.schema'
import {
  findOperatorByName,
  findOperatorsByIdentity,
  identityFromInfo,
  OperatorInfo as ModelsOperator,
  OPERATORS,
} from 'models/operator'
import { favOperatorAtom } from 'store/useFavOperators'

type OperatorInfo = ModelsOperator & Partial<CopilotDocV1.Operator>

export enum DEFAULTPROFID {
  ALL = 'allProf',
  FAV = 'favProf',
  OTHERS = 'othersProf',
}

export enum DEFAULTSUBPROFID {
  ALL = 'allSubProf',
  SELECTED = 'selectedProf',
}

export interface ProfFilter {
  selectedProf: [string, string]
}
export const defaultProfFilter: ProfFilter = {
  selectedProf: [DEFAULTPROFID.ALL, DEFAULTSUBPROFID.ALL],
}

export interface RarityFilter {
  selectedRarity: number[]
  reverse: boolean
}
export const defaultRarityFilter: RarityFilter = {
  selectedRarity: Array.from(new Array(Math.max(...OPERATORS.map(({ rarity }) => rarity)) + 1).keys()).slice(
    Math.min(...OPERATORS.map(({ rarity }) => rarity)),
  ),
  reverse: false,
}

export interface PaginationFilter {
  size: number
  current: number
}
export const defaultPagination: PaginationFilter = {
  current: 1,
  size: 60,
}

interface OperatorFilterProviderProp {
  children: ReactNode
  existedOperators: CopilotDocV1.Operator[]
  isSelected?: (operator: CopilotDocV1.Operator, fromFavorites: boolean) => boolean
}

type UseState<T> = [T, Dispatch<SetStateAction<T>>]

type OperatorFilterProviderData = {
  usePaginationFilterState: UseState<PaginationFilter>
  useProfFilterState: UseState<ProfFilter>
  useRarityFilterState: UseState<RarityFilter>
  operatorFiltered: {
    data: OperatorInfo[]
    meta: {
      dataTotal: number
    }
  }
}

const OperatorFilterContext = createContext<OperatorFilterProviderData>({} as OperatorFilterProviderData)

export const OperatorFilterProvider: FC<OperatorFilterProviderProp> = ({ children, existedOperators, isSelected }) => {
  const [paginationFilter, setPaginationFilter] = useState<PaginationFilter>(defaultPagination)
  const [profFilter, setProfFilter] = useState<ProfFilter>(defaultProfFilter)
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>(defaultRarityFilter)

  return (
    <OperatorFilterContext.Provider
      value={{
        usePaginationFilterState: [paginationFilter, setPaginationFilter],
        useProfFilterState: [profFilter, setProfFilter],
        useRarityFilterState: [rarityFilter, setRarityFilter],
        operatorFiltered: useOperatorFiltered(profFilter, paginationFilter, rarityFilter, existedOperators, isSelected),
      }}
    >
      {children}
    </OperatorFilterContext.Provider>
  )
}

export const useOperatorFilterProvider = () => useContext(OperatorFilterContext)

const generateCustomizedOperInfo = (name: string): OperatorInfo => ({
  id: 'customized-' + name,
  name,
  prof: 'TOKEN',
  subProf: 'customized',
  name_en: '',
  alias: 'customized-operator',
  rarity: 0,
  alt_name: 'custormized operator named' + name,
})

const useOperatorFiltered = (
  profFilter: ProfFilter,
  paginationFilter: PaginationFilter,
  rarityFilter: RarityFilter,
  existedSheetOperators: CopilotDocV1.Operator[],
  isSelected: OperatorFilterProviderProp['isSelected'],
) => {
  const { allOperators, favOperatorsInfo } = useOperatorFilterSource(existedSheetOperators)

  const filterResult = useMemo(() => {
    const fromFavorites = profFilter.selectedProf[0] === DEFAULTPROFID.FAV
    const sourceOperators = fromFavorites ? favOperatorsInfo : allOperators
    const filteredOperators: OperatorInfo[] = []

    for (const operator of sourceOperators) {
      if (!matchProfFilter(operator, profFilter) || !matchRarityFilter(operator, rarityFilter)) continue
      if (profFilter.selectedProf[1] === DEFAULTSUBPROFID.SELECTED) {
        const selected = isSelected
          ? isSelected(fromFavorites ? operator : identityFromInfo(operator), fromFavorites)
          : existedSheetOperators.some((op) => op.name === operator.name)
        if (!selected) continue
      }
      filteredOperators.push(operator)
    }

    filteredOperators.sort(({ rarity: rarityA }, { rarity: rarityB }) =>
      rarityFilter.reverse ? rarityA - rarityB : rarityB - rarityA,
    )

    return filteredOperators
  }, [allOperators, favOperatorsInfo, profFilter, rarityFilter, existedSheetOperators, isSelected])

  return {
    // return data after being paginated
    data: filterResult.slice(0, paginationFilter.current * paginationFilter.size),
    meta: {
      dataTotal: filterResult.length,
    },
  }
}

const useOperatorFilterSource = (existedSheetOperators: CopilotDocV1.Operator[]) => {
  const favOperators = useAtomValue(favOperatorAtom)
  const customizedOperatorsInfo = useMemo<OperatorInfo[]>(() => {
    const customizedOperators = new Map<string, OperatorInfo>()

    existedSheetOperators.forEach(({ name }) => {
      if (!findOperatorByName(name)) {
        customizedOperators.set(name, generateCustomizedOperInfo(name))
      }
    })

    return [...customizedOperators.values()]
  }, [existedSheetOperators])
  const allOperators = useMemo(() => [...OPERATORS, ...customizedOperatorsInfo], [customizedOperatorsInfo])
  const favOperatorsInfo = useMemo<OperatorInfo[]>(
    () =>
      favOperators.map((operator) => ({
        ...(findOperatorsByIdentity(operator)[0] || generateCustomizedOperInfo(operator.name)),
        ...operator,
      })),
    [favOperators],
  )
  return { allOperators, favOperatorsInfo }
}

const matchProfFilter = (operator: OperatorInfo, { selectedProf: [prof, subProf] }: ProfFilter) => {
  const profMatched =
    prof === DEFAULTPROFID.ALL ||
    prof === DEFAULTPROFID.FAV ||
    (prof === DEFAULTPROFID.OTHERS ? operator.prof === 'TOKEN' : operator.prof === prof)

  if (!profMatched) return false

  return subProf === DEFAULTSUBPROFID.ALL || subProf === DEFAULTSUBPROFID.SELECTED || operator.subProf === subProf
}

const matchRarityFilter = ({ rarity }: OperatorInfo, { selectedRarity }: RarityFilter) => {
  return selectedRarity.includes(rarity)
}
