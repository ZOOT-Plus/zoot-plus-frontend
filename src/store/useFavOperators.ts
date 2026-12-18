import { atom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { omit, uniqueId } from 'lodash-es'

import { CopilotDocV1 } from '../models/copilot.schema'

type Operator = CopilotDocV1.Operator
export type FavOperator = Omit<Operator, (typeof operatorIgnoreKeyDic)[number]>

export const operatorIgnoreKeyDic = ['id', '_id'] as const

const favOperatorCoreAtom = atomWithStorage<FavOperator[]>('zoot-plus-fav-operator', [])

export const favOperatorAtom = atom(
  (get) => get(favOperatorCoreAtom),
  (_get, set, favOperators: Operator[]) => {
    set(favOperatorCoreAtom, favOperators.map((item) => omit(item, [...operatorIgnoreKeyDic])) as FavOperator[])
  },
)

export const favOperatorsWithIdAtom = atom((get) => get(favOperatorAtom).map((fav) => ({ ...fav, id: uniqueId() })))
