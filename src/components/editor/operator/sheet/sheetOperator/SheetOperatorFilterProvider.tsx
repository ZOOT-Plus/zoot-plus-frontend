import { useAtomValue } from 'jotai'
import { Dispatch, FC, ReactNode, SetStateAction, createContext, useContext, useMemo, useState } from 'react'

import { languageAtom, useTranslation } from 'i18n/i18n'
import { CopilotDocV1 } from 'models/copilot.schema'
import {
  findOperatorByName,
  findOperatorsByIdentity,
  getOperatorConfig,
  identityFromInfo,
  matchOperatorIdentity,
  OperatorInfo as ModelsOperator,
  OPERATORS,
  PROFESSIONS,
} from 'models/operator'
import { favOperatorsWithIdAtom, FavOperator } from 'store/useFavOperators'

type OperatorInfo = ModelsOperator & { favorite?: FavOperator & { id: string } }

function sheetOperatorConfig(info: OperatorInfo): CopilotDocV1.Operator {
  return info.favorite ? getOperatorConfig(info.favorite) : identityFromInfo(info)
}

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

function useProfessionOptions(profId: string) {
  const language = useAtomValue(languageAtom)
  const labels = useTranslation().components.editor.operator.sheet.sheetOperator.ProfClassificationWithFilters
  return useMemo(() => {
    const localize = ({ id, name, name_en }: { id: string; name: string; name_en?: string }) => ({
      id,
      name: language === 'en' && name_en ? name_en : name,
    })
    const sub = PROFESSIONS.find((p) => p.id === profId)?.sub ?? []
    return {
      formattedProfessions: [
        { id: DEFAULTPROFID.ALL, name: labels.all },
        { id: DEFAULTPROFID.FAV, name: labels.favorites },
        ...PROFESSIONS.map(localize),
        { id: DEFAULTPROFID.OTHERS, name: labels.others },
      ],
      subProfs: [
        { id: DEFAULTSUBPROFID.ALL, name: labels.all },
        { id: DEFAULTSUBPROFID.SELECTED, name: labels.selected },
        ...sub.map(localize),
      ],
    }
  }, [labels, language, profId])
}

type OperatorFilterProviderData = ReturnType<typeof useProfessionOptions> & {
  usePaginationFilterState: UseState<PaginationFilter>
  useProfFilterState: UseState<ProfFilter>
  useRarityFilterState: UseState<RarityFilter>
  operatorFiltered: {
    data: { operator: CopilotDocV1.Operator; favoriteId?: string }[]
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
        ...useProfessionOptions(profFilter.selectedProf[0]),
        usePaginationFilterState: [paginationFilter, setPaginationFilter],
        useProfFilterState: [
          profFilter,
          (next) => {
            setPaginationFilter(defaultPagination)
            setProfFilter(next)
          },
        ],
        useRarityFilterState: [
          rarityFilter,
          (next) => {
            setPaginationFilter(defaultPagination)
            setRarityFilter(next)
          },
        ],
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
    const sourceOperators: OperatorInfo[] = fromFavorites ? favOperatorsInfo : allOperators
    const filteredOperators: OperatorInfo[] = []

    for (const operator of sourceOperators) {
      if (!matchProfFilter(operator, profFilter) || !matchRarityFilter(operator, rarityFilter)) continue
      if (profFilter.selectedProf[1] === DEFAULTSUBPROFID.SELECTED) {
        const config = sheetOperatorConfig(operator)
        const selected = isSelected
          ? isSelected(config, fromFavorites)
          : existedSheetOperators.some((op) => matchOperatorIdentity(op, config))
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
    data: filterResult.slice(0, paginationFilter.current * paginationFilter.size).map((info) => ({
      operator: sheetOperatorConfig(info),
      favoriteId: info.favorite?.id,
    })),
    meta: {
      dataTotal: filterResult.length,
    },
  }
}

const useOperatorFilterSource = (existedSheetOperators: CopilotDocV1.Operator[]) => {
  const favOperators = useAtomValue(favOperatorsWithIdAtom)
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
        favorite: operator,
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
