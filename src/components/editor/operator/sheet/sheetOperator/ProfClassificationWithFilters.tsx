import { Button } from 'components/ui/Button'
import { Divider, H4, H5 } from 'components/ui/Display'
import { Popover } from 'components/ui/Popover'
import { ListFilter } from 'lucide-react'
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
import s from './ProfClassificationWithFilters.module.css'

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
    <div className={s.tools}>
      <Popover
        content={
          <>
            <OperatorRaritySelect />
          </>
        }
      >
        <Button minimal icon={ListFilter} />
      </Popover>
      <OperatorMutipleSelect />
      <OperatorBackToTop {...{ toTop }} />
    </div>
  )

  return (
    <div className={s.filters}>
      <ul className={s.professions}>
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
      <Divider className={s.divider} />
      <div className={s.branches}>
        <ul>
          {subProfs.map((subProf) => (
            <li key={subProf.id}>
              <H4
                className={clsx(
                  s.branch,
                  selectedProf.includes(subProf.id) && s.selected,
                  subProf.name.length > 3 && s.longLabel,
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
    <li className={s.profession} title={name} role="presentation" onClick={onProfClick}>
      {(Object.values(DEFAULTPROFID) as string[]).includes(profId) ? (
        <H5 className={s.label}>{name}</H5>
      ) : (
        <img {...restImgProps} className={s.icon} src={'/assets/prof-icons/' + profId + '.png'} alt="" title={name} />
      )}
      {selected && <div className={s.marker} />}
    </li>
  )
}
