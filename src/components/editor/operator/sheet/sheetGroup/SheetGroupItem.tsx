import { Alert, Collapse } from 'components/ui/Dialog'
import { Button } from 'components/ui/Button'
import { Card } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { ArrowLeft, Check, Star, TriangleAlert, Users } from 'lucide-react'
import { useAtomValue, useSetAtom } from 'jotai'
import { FC, ReactNode, useRef, useState } from 'react'

import { CardDeleteOption } from 'components/editor/CardOptions'
import { getOperatorConfig, isSameGroupConfig, matchOperatorIdentity } from 'models/operator'
import { favGroupAtom, favGroupsWithIdAtom } from 'store/useFavGroups'

import { useTranslation } from '../../../../../i18n/i18n'
import { Group, Operator } from '../../EditorSheet'
import { GroupListModifyProp } from '../SheetGroup'
import { OperatorNoData } from '../SheetNoneData'
import { useSheet } from '../SheetProvider'
import { CollapseButton, SheetGroupOperatorSelectProp } from './CollapseButton'
import { OperatorInGroupItem, OperatorInGroupItemProp } from './OperatorInGroupItem'
import { SheetOperatorEditor } from './SheetOperatorEditor'
import s from '../SheetGroup.module.css'

export interface GroupItemProps extends SheetGroupOperatorSelectProp, GroupListModifyProp {
  exist: boolean
  pinned: boolean
}

const GroupTitle = ({ groupTitle, renameSubmit }: { renameSubmit?: (newName: string) => void; groupTitle: string }) => {
  const t = useTranslation()
  const [editName, setEditName] = useState('')
  const [nameEditState, setNameEditState] = useState(false)
  const [alertState, setAlertState] = useState(false)
  // handle differ priority of capture events
  const ignoreBlur = useRef(false)
  const blurHandle = () => {
    if (!ignoreBlur.current) {
      if (groupTitle !== editName && editName) setAlertState(true)
      setNameEditState(false)
    } else ignoreBlur.current = false
  }
  const editCancel = () => {
    setNameEditState(false)
    setEditName('')
    setAlertState(false)
  }
  const inputRef = useRef<HTMLInputElement | null>(null)
  const editContinue = () => {
    setNameEditState(true)
    setAlertState(false)
    inputRef.current?.focus()
  }

  return (
    <>
      <Alert
        onConfirm={editContinue}
        intent={'danger'}
        onCancel={editCancel}
        confirmButtonText={t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.cancel}
        cancelButtonText={t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.confirm}
        isOpen={alertState}
      >
        <p>{t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.unsaved_changes}</p>
      </Alert>
      <form
        className={s.rename}
        onSubmit={(event) => {
          event.preventDefault()
          ignoreBlur.current = true
          if (editName.trim() && editName.trim() !== groupTitle) renameSubmit?.(editName.trim())
          inputRef.current?.blur()
          editCancel()
        }}
      >
        <div className={s.title}>
          <Icon icon={Users} />
          <input
            title={t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.edit_group_name}
            className={s.nameInput}
            autoComplete="off"
            disabled={!renameSubmit}
            onFocus={() => setNameEditState(true)}
            placeholder={groupTitle}
            type="text"
            ref={inputRef}
            onBlur={blurHandle}
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
          />
          {nameEditState && <Button minimal icon={Check} type="submit" onMouseDown={(e) => e.preventDefault()} />}
        </div>
      </form>
    </>
  )
}

type ItemType = 'recommend' | 'selected' | 'fav'

export interface SheetGroupItemProp {
  groupInfo: Group & { id?: string }
  itemType: ItemType
}

export const SheetGroupItem: FC<SheetGroupItemProp> = ({ groupInfo, itemType }) => {
  const { selected, onGroupNameChange, defaultOperatorCollapseOpen, ActionList, onOperatorSkillChange } =
    useSheetGroupItemController({
      groupInfo,
      itemType,
    })
  const [operatorCollapse, setOperatorCollapse] = useState(defaultOperatorCollapseOpen)

  return (
    <Card interactive={!selected} className={s.group}>
      <div className={s.groupHeader}>
        <GroupTitle groupTitle={groupInfo.name} renameSubmit={onGroupNameChange} />
        <div className={s.actions}>
          <CollapseButton isCollapse={operatorCollapse} onClick={() => setOperatorCollapse((prev) => !prev)} />
          {ActionList}
        </div>
      </div>
      <Collapse isOpen={operatorCollapse}>
        <div className={s.members}>
          {groupInfo.opers?.length
            ? groupInfo.opers?.map((item) => (
                <OperatorInGroupItem
                  key={item._id ?? item.name + ':' + item.role}
                  operatorInfo={item}
                  onOperatorSkillChange={onOperatorSkillChange}
                />
              ))
            : !selected && <OperatorNoData />}
          {selected && <SheetOperatorEditor {...groupInfo} />}
        </div>
      </Collapse>
    </Card>
  )
}

type SheetGroupItemController = {
  selected: boolean
  onGroupNameChange: ((name: string) => void) | undefined
  defaultOperatorCollapseOpen: boolean
  onOperatorSkillChange: OperatorInGroupItemProp['onOperatorSkillChange']
  ActionList: ReactNode
}

const useSheetGroupItemController = ({ groupInfo, itemType }: SheetGroupItemProp): SheetGroupItemController => {
  const { name, opers = [], ...rest } = groupInfo
  const t = useTranslation()
  const { submitGroupInSheet, removeGroup, existedGroups, applyFavoriteGroup } = useSheet()
  const favGroup = useAtomValue(favGroupsWithIdAtom)
  const setFavGroup = useSetAtom(favGroupAtom)

  switch (itemType) {
    case 'selected': {
      const sameName = favGroup.filter((group) => group.name === name)
      const pinned = sameName.find((group) => isSameGroupConfig(groupInfo, group))
      const replacement = sameName.length === 1 ? sameName[0] : undefined

      const onPinChange: GroupPinOptionProp['onPinChange'] = () => {
        if (pinned) return setFavGroup(favGroup.filter((group) => group.id !== pinned.id))
        const next = { name, opers: opers.map(getOperatorConfig) }
        setFavGroup(
          replacement ? favGroup.map((group) => (group.id === replacement.id ? next : group)) : [...favGroup, next],
        )
      }
      return {
        selected: true,
        onGroupNameChange: (name: string) => submitGroupInSheet({ opers, ...rest, name }),
        defaultOperatorCollapseOpen: true,
        onOperatorSkillChange: (operator: Operator) => {
          const nextOpers = opers.map((item) => (matchOperatorIdentity(item, operator) ? operator : item))
          submitGroupInSheet({ opers: nextOpers, name, ...rest })
        },
        ActionList: (
          <>
            <CardDeleteOption
              onClick={() => {
                const groupIndex = existedGroups.indexOf(groupInfo)
                if (groupIndex !== -1) {
                  removeGroup(groupIndex)
                }
              }}
            />
            <GroupPinOption pinned={!!pinned} onPinChange={onPinChange} isDuplicate={!!replacement} />
          </>
        ),
      }
    }
    case 'recommend': {
      return {
        selected: false,
        onGroupNameChange: undefined,
        defaultOperatorCollapseOpen: false,
        onOperatorSkillChange: undefined,
        ActionList: (
          <>
            <Button
              minimal
              icon={ArrowLeft}
              title={t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.use_recommended_group}
              onClick={() => submitGroupInSheet({ name, opers })}
            />
          </>
        ),
      }
    }
    case 'fav': {
      const selected = !applyFavoriteGroup && existedGroups.find((group) => group.name === name)
      const equal = selected && isSameGroupConfig(selected, groupInfo)
      const updateFavorite = (next: Group) =>
        setFavGroup(favGroup.map((group) => (group.id === groupInfo.id ? next : group)))
      const onPinChange: GroupPinOptionProp['onPinChange'] = () => {
        setFavGroup(favGroup.filter((group) => group.id !== groupInfo.id))
      }

      return {
        selected: false,
        onGroupNameChange: (name: string) => updateFavorite({ ...groupInfo, name }),
        defaultOperatorCollapseOpen: false,
        onOperatorSkillChange: (operator: Operator) => {
          const nextOpers = opers.map((item) => (matchOperatorIdentity(item, operator) ? operator : item))
          updateFavorite({ ...groupInfo, opers: nextOpers })
        },
        ActionList: (
          <>
            <Button
              minimal
              disabled={!!selected}
              icon={selected && equal ? Check : ArrowLeft}
              title={
                selected
                  ? equal
                    ? t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.already_added
                    : t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.same_name_detected
                  : t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.use_recommended_group
              }
              onClick={() =>
                applyFavoriteGroup
                  ? applyFavoriteGroup(groupInfo)
                  : submitGroupInSheet({ name, opers: opers.map(getOperatorConfig) })
              }
            />
            <GroupPinOption pinned onPinChange={onPinChange} />
          </>
        ),
      }
    }
    default:
      return {
        selected: false,
        onGroupNameChange: undefined,
        defaultOperatorCollapseOpen: false,
        onOperatorSkillChange: undefined,
        ActionList: <></>,
      }
  }
}

interface GroupPinOptionProp {
  pinned: boolean
  onPinChange?: () => void
  isDuplicate?: boolean
}

const GroupPinOption: FC<GroupPinOptionProp> = ({ pinned, onPinChange, isDuplicate = false }) => {
  const t = useTranslation()

  const pinText = pinned
    ? t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.remove_from_favorites
    : isDuplicate
      ? t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.will_replace_same_name
      : t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.add_to_favorites

  return (
    <Popover
      disabled={!pinned && !isDuplicate}
      content={
        <Menu className={s.pinMenu}>
          <MenuItem
            text={pinText}
            icon={pinned ? <Icon icon={Star} filled /> : isDuplicate ? TriangleAlert : Star}
            onClick={onPinChange}
          />
        </Menu>
      }
    >
      <Button
        minimal
        icon={pinned ? <Icon icon={Star} filled /> : Star}
        title={pinText}
        onClick={pinned || isDuplicate ? undefined : onPinChange}
      />
    </Popover>
  )
}
