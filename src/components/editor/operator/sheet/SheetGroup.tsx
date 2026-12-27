import { Button } from 'components/ui/Button'
import { Divider, H6 } from 'components/ui/Display'
import { InputGroup } from 'components/ui/Forms'
import { Icon } from 'components/ui/Icon'
import { Check, Plus, RotateCcw, Settings, Star, ThumbsUp, Users } from 'lucide-react'
import { useAtomValue } from 'jotai'
import { FC, useMemo, useState } from 'react'

import { AppToaster } from 'components/Toaster'
import { findOperatorsByIdentity, PROFESSIONS } from 'models/operator'
import { favGroupsWithIdAtom } from 'store/useFavGroups'

import { useTranslation } from '../../../../i18n/i18n'
import { Group, Operator } from '../EditorSheet'
import { SheetContainerSkeleton, SheetContainerSkeletonProps } from './SheetContainerSkeleton'
import { GroupNoData } from './SheetNoneData'
import { useSheet } from './SheetProvider'
import { SheetGroupItem, SheetGroupItemProp } from './sheetGroup/SheetGroupItem'
import s from './SheetGroup.module.css'

export interface SheetGroupProps {}

export interface GroupListModifyProp {
  groupAddHandle?: (value: Group) => void
  groupRemoveHandle?: (_id: string) => void
  groupPinHandle?: (value: Group) => void
  groupUpdateHandle?: (value: Group) => void
}

const EditorGroupName: FC = () => {
  const t = useTranslation()
  const [groupName, setGroupName] = useState('')

  const { submitGroupInSheet } = useSheet()

  const addGroupHandle = () => {
    const name = groupName.trim()
    if (!name) {
      AppToaster.show({
        message: t.components.editor.operator.sheet.SheetGroup.group_name_empty,
        intent: 'danger',
      })
    } else {
      if (submitGroupInSheet({ name })) setGroupName('')
    }
  }

  return (
    <div className={s.newGroup}>
      <InputGroup
        type="text"
        value={groupName}
        placeholder={t.components.editor.operator.sheet.SheetGroup.enter_group_name}
        onChange={(e) => setGroupName(e.target.value)}
        fill
      />
      <div className={s.actions}>
        <Button
          minimal
          icon={Check}
          title={t.components.editor.operator.sheet.SheetGroup.add}
          onClick={addGroupHandle}
        />
        <Button
          minimal
          icon={RotateCcw}
          title={t.components.editor.operator.sheet.SheetGroup.reset}
          onClick={() => setGroupName('')}
        />
      </div>
    </div>
  )
}

const SheetGroup: FC<SheetGroupProps> = () => {
  const t = useTranslation()
  const { existedGroups, existedOperators } = useSheet()

  const defaultGroup = useMemo<Group[]>(
    () =>
      Object.entries(
        existedOperators.reduce(
          (acc, { name, ...rest }) => {
            const { prof = '', subProf = '' } = findOperatorsByIdentity({ name, role: rest.role })[0] || {}
            const profInfo = PROFESSIONS.find(({ id }) => id === prof)
            const subProfName = profInfo?.sub?.find(({ id }) => id === subProf)?.name
            const key = (profInfo?.name || '其它') + (profInfo?.name ? '-' : '') + (subProfName || '')
            if (!acc[key]) acc[key] = []
            acc[key].push({ name, ...rest })
            return acc
          },
          {} as Record<string, Operator[]>,
        ),
      ).map(([key, value]) => ({
        name: key,
        opers: value,
      })),
    [existedOperators],
  )

  const favGroups = useAtomValue(favGroupsWithIdAtom)

  return (
    <>
      <div className={s.columns}>
        <div className={s.configured}>
          <div className={s.scroll}>
            <SheetContainerSkeleton
              title={t.components.editor.operator.sheet.SheetGroup.add_operator_group}
              icon={Plus}
              mini
              className={s.header}
            >
              <EditorGroupName />
            </SheetContainerSkeleton>
            <SheetGroupItemsWithSkeleton
              title={t.components.editor.operator.sheet.SheetGroup.configured_groups}
              icon={Settings}
              mini
              groups={existedGroups}
              itemType="selected"
            />
            {!!existedGroups.length && (
              <H6 className={s.count}>
                {t.components.editor.operator.sheet.SheetGroup.group_count({
                  count: existedGroups.length,
                })}
              </H6>
            )}
          </div>
        </div>
        <Divider />
        <div className={s.suggestions}>
          <SheetGroupItemsWithSkeleton
            title={t.components.editor.operator.sheet.SheetGroup.recommended_groups}
            icon={ThumbsUp}
            mini
            groups={defaultGroup}
            itemType="recommend"
          />
          <SheetGroupItemsWithSkeleton
            title={t.components.editor.operator.sheet.SheetGroup.favorite_groups}
            icon={<Icon icon={Star} filled />}
            mini
            groups={favGroups}
            itemType="fav"
          />
        </div>
      </div>
    </>
  )
}

export const SheetGroupContainer: FC<SheetGroupProps> = () => {
  const t = useTranslation()
  return (
    <SheetContainerSkeleton title={t.components.editor.operator.sheet.SheetGroup.set_operator_groups} icon={Users}>
      <SheetGroup />
    </SheetContainerSkeleton>
  )
}

const SheetGroupItemsWithSkeleton: FC<
  SheetContainerSkeletonProps & {
    groups: SheetGroupItemProp['groupInfo'][]
    itemType: SheetGroupItemProp['itemType']
  }
> = ({ groups, itemType, ...sheetContainerSkeletonProps }) => (
  <SheetContainerSkeleton {...sheetContainerSkeletonProps}>
    <div>
      {groups.length ? (
        groups.map((item, index) => (
          <SheetGroupItem key={item._id ?? item.id ?? item.name + ':' + index} groupInfo={item} itemType={itemType} />
        ))
      ) : (
        <GroupNoData />
      )}
    </div>
  </SheetContainerSkeleton>
)
