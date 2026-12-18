import { Button, Divider, H4, H5, PopoverNext } from '@blueprintjs/core'

import clsx from 'clsx'
import { FC, ImgHTMLAttributes, useEffect } from 'react'

import {
  DEFAULTPROFID,
  DEFAULTSUBPROFID,
  defaultPagination,
  useOperatorFilterProvider,
} from './SheetOperatorFilterProvider'
import { OperatorBackToTop } from './toolBox/OperatorBackToTop'
import { OperatorMutipleSelect } from './toolBox/OperatorMutipleSelect'
import { OperatorRaritySelect } from './toolBox/OperatorRaritySelect'

export interface ProfClassificationWithFiltersProp {
  toTop: () => void
}

export const ProfClassificationWithFilters: FC<ProfClassificationWithFiltersProp> = ({ toTop }) => {
  const {
    formattedProfessions,
    subProfs,
    useProfFilterState: [{ selectedProf }, setProfFilter],
    usePaginationFilterState: [_, setPaginationFilter],
  } = useOperatorFilterProvider()

  useEffect(() => {
    toTop()
    setPaginationFilter(defaultPagination)
  }, [selectedProf, setPaginationFilter, toTop])

  const ToolBox = (
    <div className="flex flex-col absolute bottom-0">
      <PopoverNext
        content={
          <>
            <OperatorRaritySelect />
          </>
        }
      >
        <Button minimal icon="filter-list" />
      </PopoverNext>
      <OperatorMutipleSelect />
      <OperatorBackToTop {...{ toTop }} />
    </div>
  )

  return (
    <div className="flex flex-row-reverse relative h-full">
      <ul className="h-full flex flex-col w-6 sm:w-12">
        {formattedProfessions.map((prof) => (
          <ProfIcon
            key={prof.id}
            profId={prof.id}
            name={prof.name}
            selected={selectedProf.includes(prof.id)}
            onProfClick={() =>
              setProfFilter((prev) => ({
                ...prev,
                selectedProf: [prof.id, DEFAULTSUBPROFID.ALL],
              }))
            }
          />
        ))}
      </ul>
      <Divider className="mr-0" />
      <div className="h-full flex flex-col justify-center items-end absolute right-full sm:relative sm:left-0">
        <ul>
          {subProfs.map((subProf) => (
            <li key={subProf.id}>
              <H4
                className={clsx(
                  'truncate cursor-pointer my-3 opacity-50 hover:underline hover:opacity-90',
                  selectedProf.includes(subProf.id) && '!opacity-100 underline',
                  subProf.name.length > 3 && '!text-base',
                )}
                onClick={() =>
                  setProfFilter(({ selectedProf, ...rest }) => ({
                    selectedProf: [selectedProf[0], subProf.id],
                    ...rest,
                  }))
                }
              >
                {subProf.name}
              </H4>
            </li>
          ))}
        </ul>
        {ToolBox}
      </div>
    </div>
  )
}

interface ProfIconProp extends ImgHTMLAttributes<HTMLImageElement> {
  name: string
  profId: string
  selected: boolean
  onProfClick: () => void
}

const ProfIcon: FC<ProfIconProp> = ({ name, profId, selected, onProfClick, ...restImgProps }) => {
  return (
    <li
      className="grow cursor-pointer relative flex justify-center items-center"
      title={name}
      role="presentation"
      onClick={onProfClick}
    >
      {(Object.values(DEFAULTPROFID) as string[]).includes(profId) ? (
        <H5 className="!text-xs sm:!text-base truncate">{name}</H5>
      ) : (
        <img
          {...restImgProps}
          className="invert dark:invert-0"
          src={'/assets/prof-icons/' + profId + '.png'}
          alt=""
          title={name}
        />
      )}
      {selected && <div className="h-full w-1 bg-black dark:bg-white absolute top-0 right-full rounded" />}
    </li>
  )
}
