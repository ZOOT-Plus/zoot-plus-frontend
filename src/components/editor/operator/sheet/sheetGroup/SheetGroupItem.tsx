import { Alert, Button, Card, Collapse, Icon, Intent, Menu, MenuItem, PopoverNext } from '@blueprintjs/core'

import clsx from 'clsx'
import { useAtom } from 'jotai'
import { FC, ReactNode, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'

import { CardDeleteOption } from 'components/editor/CardOptions'
import { getOperatorConfig, isSameGroupConfig, matchOperatorIdentity } from 'models/operator'
import { favGroupAtom } from 'store/useFavGroups'

import { useTranslation } from '../../../../../i18n/i18n'
import { Group, Operator } from '../../EditorSheet'
import { GroupListModifyProp } from '../SheetGroup'
import { OperatorNoData } from '../SheetNoneData'
import { useSheet } from '../SheetProvider'
import { CollapseButton, SheetGroupOperatorSelectProp } from './CollapseButton'
import { OperatorInGroupItem, OperatorInGroupItemProp } from './OperatorInGroupItem'
import { SheetOperatorEditor } from './SheetOperatorEditor'

export interface GroupItemProps extends SheetGroupOperatorSelectProp, GroupListModifyProp {
  exist: boolean
  pinned: boolean
}

const GroupTitle = ({
  groupTitle,
  // editable,
  renameSubmit,
}: {
  editable: boolean
  renameSubmit?: (newName: string) => void
  groupTitle: string
}) => {
  const t = useTranslation()
  const editable = !!renameSubmit
  const [editName, setEditName] = useState('')
  const [nameEditState, setNameEditState] = useState(false)
  const [alertState, setAlertState] = useState(false)
  const { register, handleSubmit, reset } = useForm<Group>()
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
    setEditName(groupTitle)
    reset()
    setAlertState(false)
  }
  const inputRef = useRef<HTMLInputElement | null>(null)
  const { ref, ...registerRest } = register('name', {
    onBlur: blurHandle,
    value: editName,
    onChange: (e) => setEditName(e.target.value),
  })
  const editContinue = () => {
    setNameEditState(true)
    setAlertState(false)
    inputRef.current?.focus()
  }

  return (
    <>
      <Alert
        onConfirm={editContinue}
        intent={Intent.DANGER}
        onCancel={editCancel}
        confirmButtonText={t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.cancel}
        cancelButtonText={t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.confirm}
        isOpen={alertState}
      >
        <p>{t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.unsaved_changes}</p>
      </Alert>
      <form
        className="flex items-center"
        onSubmit={handleSubmit(() => {
          ignoreBlur.current = true
          renameSubmit?.(editName || groupTitle)
          setNameEditState(false)
          inputRef.current?.blur()
        })}
      >
        <div className="flex items-center w-full">
          <Icon icon="people" />
          <input
            title={t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.edit_group_name}
            className={clsx('ml-1 w-full bg-transparent text-xs', !editable && 'placeholder:text-current')}
            autoComplete="off"
            disabled={!editable}
            onFocus={() => setNameEditState(true)}
            placeholder={groupTitle}
            type="text"
            ref={(e) => {
              ref(e)
              inputRef.current = e
            }}
            onKeyDown={(e) => {
              if (e.key.toLowerCase() === 'enter') e.preventDefault()
            }}
            {...registerRest}
          />
          {nameEditState && <Button minimal icon="tick" type="submit" onMouseDown={(e) => e.preventDefault()} />}
        </div>
      </form>
    </>
  )
}

type ItemType = 'recommend' | 'selected' | 'fav'

export interface SheetGroupItemProp {
  groupInfo: Group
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
    <Card interactive={!selected} className="mt-1 mx-0.5">
      <div className="flex items-center justify-between">
        <GroupTitle groupTitle={groupInfo.name} editable renameSubmit={onGroupNameChange} />
        <div className="flex items-center">
          <CollapseButton isCollapse={operatorCollapse} onClick={() => setOperatorCollapse((prev) => !prev)} />
          {ActionList}
        </div>
      </div>
      <Collapse isOpen={operatorCollapse}>
        <div className="w-full pt-1">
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
  const { submitGroupInSheet, removeGroup, existedGroups } = useSheet()
  const [favGroup, setFavGroup] = useAtom(favGroupAtom)

  switch (itemType) {
    case 'selected': {
      const sameName = favGroup.filter((group) => group.name === name)
      const pinned = sameName.find((group) => isSameGroupConfig(groupInfo, group))
      const replacement = sameName.length === 1 ? sameName[0] : undefined

      const onPinChange: GroupPinOptionProp['onPinChange'] = () => {
        if (pinned) return setFavGroup(favGroup.filter((group) => group !== pinned))
        const next = { name, opers: opers.map(getOperatorConfig) }
        setFavGroup(replacement ? favGroup.map((group) => (group === replacement ? next : group)) : [...favGroup, next])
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
                const groupIndex = existedGroups.findIndex(({ name: nameInExist }) => nameInExist === name)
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
              icon="arrow-left"
              title={t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.use_recommended_group}
              onClick={() => submitGroupInSheet({ name, opers })}
            />
          </>
        ),
      }
    }
    case 'fav': {
      const selected = existedGroups.find(({ name: nameInExist }) => nameInExist === name)
      const equal = selected && isSameGroupConfig(selected, groupInfo)
      const updateFavorite = (next: Group) => setFavGroup(favGroup.map((group) => (group === groupInfo ? next : group)))
      const onPinChange: GroupPinOptionProp['onPinChange'] = () => {
        setFavGroup(favGroup.filter((group) => group !== groupInfo))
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
              icon={selected && equal ? 'tick' : 'arrow-left'}
              title={
                selected
                  ? equal
                    ? t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.already_added
                    : t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.same_name_detected
                  : t.components.editor.operator.sheet.sheetGroup.SheetGroupItem.use_recommended_group
              }
              onClick={() => submitGroupInSheet({ name, opers: opers.map(getOperatorConfig) })}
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
    <PopoverNext
      disabled={!pinned && !isDuplicate}
      content={
        <Menu className="p-0">
          <MenuItem
            text={pinText}
            icon={pinned ? 'star' : isDuplicate ? 'warning-sign' : 'star-empty'}
            onClick={onPinChange}
          />
        </Menu>
      }
    >
      <Button
        minimal
        icon={pinned ? 'star' : 'star-empty'}
        title={pinText}
        onClick={pinned || isDuplicate ? undefined : onPinChange}
      />
    </PopoverNext>
  )
}
