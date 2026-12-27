import { Button } from 'components/ui/Button'
import { Card } from 'components/ui/Display'
import { Dialog } from 'components/ui/Dialog'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crosshair,
  Ellipsis,
  Info,
  Plus,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react'
import dialog from 'components/ui/Dialog.module.css'

import { SortableContext } from '@dnd-kit/sortable'
import clsx from 'clsx'
import Fuse from 'fuse.js'
import { PrimitiveAtom, useAtom, useAtomValue } from 'jotai'
import { useAtomCallback } from 'jotai/utils'
import { FC, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { i18n, useTranslation } from '../../../../i18n/i18n'
import { getLocalizedOperatorName, isSameGroupConfig } from '../../../../models/operator'
import { FavGroup } from '../../../../store/useFavGroups'
import { useDebouncedQuery } from '../../../../utils/useDebouncedQuery'
import { Suggest } from '../../../Suggest'
import { Droppable, Sortable, useStableArray } from '../../../dnd'
import { BaseEditorGroup, editorAtoms, useActiveState, useEdit } from '../../core/editor-state'
import {
  FavoriteGroupOperatorsConflictError,
  editorFavGroupsAtom,
  useApplyFavoriteGroup,
  useFavoriteGroupControls,
} from '../../core/models/favorite'
import { availableGroupName } from '../../core/models/group'
import { useOperatorControl } from '../../core/models/operator'
import { WithId } from '../../core/reconciliation'
import { useEntityErrors, useEntityWarnings } from '../../core/validation'
import { AtomRenderer } from '../AtomRenderer'
import { IssuesDisplay } from '../Validator'
import { OperatorItem } from './OperatorItem'
import { OperatorSelect } from './OperatorSelect'
import s from './OperatorEditor.module.css'

interface GroupItemProps {
  baseGroupAtom: PrimitiveAtom<BaseEditorGroup>
}

export const GroupItem: FC<GroupItemProps> = memo(({ baseGroupAtom }) => {
  const edit = useEdit()
  const baseGroup = useAtomValue(baseGroupAtom)
  const [baseGroupAtoms, dispatchBaseGroups] = useAtom(editorAtoms.baseGroupAtoms)
  const [operatorAtoms, dispatchOperators] = useAtom(baseGroup.operAtomsAtom)
  const groupOperators = useAtomValue(baseGroup.opersAtom)
  const operatorIds = useStableArray(groupOperators.map((op) => op.id))
  const { addFavoriteGroup, removeFavoriteGroup } = useFavoriteGroupControls()
  const [active, setActive] = useActiveState(editorAtoms.activeGroupIdAtom as any, baseGroup.id)
  const { addOperatorById, addOperatorByName } = useOperatorControl()
  const t = useTranslation()
  const favGroups = useAtomValue(editorFavGroupsAtom)
  const currentGroup = { id: baseGroup.id, name: baseGroup.name, opers: groupOperators }
  const sameName = favGroups.filter((group) => group.name === baseGroup.name)
  const favorite = sameName.find((group) => isSameGroupConfig(currentGroup, group))
  const [confirmingFavorite, setConfirmingFavorite] = useState(false)

  const actionContainerRef = useRef<HTMLDivElement>(null)
  const actionContainerInitialWidthRef = useRef(0)

  const toggleFavorite = () => {
    if (favorite) return removeFavoriteGroup(favorite.id)
    if (sameName.length) return setConfirmingFavorite(true)
    addFavoriteGroup(currentGroup)
  }

  return (
    <Card className={clsx(s.group, active ? s.editing : 'card-shadow-subtle')}>
      <div className={s.groupHeading}>
        <GroupTitle baseGroupAtom={baseGroupAtom} />
        <Popover
          placement="bottom"
          content={
            <Menu>
              <MenuItem
                icon={favorite ? Star : <Icon icon={Star} filled />}
                text={
                  favorite
                    ? t.components.editor2.OperatorItem.remove_from_favorites
                    : t.components.editor2.GroupItem.add_to_favorites
                }
                onClick={toggleFavorite}
              />
              <MenuItem
                icon={ArrowLeft}
                text={t.components.editor2.GroupItem.move_left}
                disabled={baseGroupAtoms.indexOf(baseGroupAtom) === 0}
                onClick={() => {
                  edit(() => {
                    dispatchBaseGroups({
                      type: 'move',
                      atom: baseGroupAtom,
                      before: baseGroupAtoms[baseGroupAtoms.indexOf(baseGroupAtom) - 1],
                    })
                    return {
                      action: 'move-group',
                      desc: i18n.actions.editor2.move_group,
                    }
                  })
                }}
              />
              <MenuItem
                icon={ArrowRight}
                text={t.components.editor2.GroupItem.move_right}
                disabled={baseGroupAtoms.indexOf(baseGroupAtom) === baseGroupAtoms.length - 1}
                onClick={() => {
                  edit(() => {
                    dispatchBaseGroups({
                      type: 'move',
                      atom: baseGroupAtom,
                      before: baseGroupAtoms[baseGroupAtoms.indexOf(baseGroupAtom) + 2],
                    })
                    return {
                      action: 'move-group',
                      desc: i18n.actions.editor2.move_group,
                    }
                  })
                }}
              />
              <MenuItem
                icon={Trash2}
                text={t.common.delete}
                intent="danger"
                onClick={() => {
                  edit(() => {
                    dispatchBaseGroups({
                      type: 'remove',
                      atom: baseGroupAtom,
                    })
                    return {
                      action: 'remove-group',
                      desc: i18n.actions.editor2.delete_group,
                    }
                  })
                }}
              />
            </Menu>
          }
        >
          <Button
            aria-label={t.components.editor2.GroupItem.group_actions}
            minimal
            icon={<Icon icon={Ellipsis} className={s.menuIcon} />}
            className={s.groupMenu}
          />
        </Popover>
      </div>
      <Dialog isOpen={confirmingFavorite} className={dialog.alert} onClose={() => setConfirmingFavorite(false)}>
        <div className={dialog.alertBody}>
          <Icon icon={Info} size={40} />
          <div className={dialog.alertContents}>{t.components.editor2.GroupItem.replace_existing_favorite_group}</div>
        </div>
        <div className={s.confirmChoices}>
          {sameName.map((group, index) => (
            <Button
              key={group.id}
              intent="primary"
              onClick={() => {
                addFavoriteGroup(currentGroup, group.id)
                setConfirmingFavorite(false)
              }}
            >
              {t.components.editor2.GroupItem.overwrite_favorite}
              {sameName.length > 1 &&
                ` #${index + 1}: ${
                  group.opers
                    ?.map(
                      (op) =>
                        getLocalizedOperatorName(op.name) +
                        (op.skill ? ' ' + t.models.operator.skill_number({ count: op.skill }) : ''),
                    )
                    .join(', ') ?? ''
                }`}
            </Button>
          ))}
          <Button
            intent="primary"
            text={t.components.editor2.GroupItem.add_as_new_favorite}
            onClick={() => {
              const name = availableGroupName(
                t.components.editor2.GroupItem.copy_name({ name: baseGroup.name }),
                favGroups,
              )
              addFavoriteGroup({ ...currentGroup, name })
              setConfirmingFavorite(false)
            }}
          />
          <Button text={t.common.cancel} onClick={() => setConfirmingFavorite(false)} />
        </div>
      </Dialog>
      <GroupIssues id={baseGroup.id} />
      <Droppable className={s.dropArea} id={baseGroup.id} data={{ type: 'group' }}>
        <SortableContext items={operatorIds}>
          <ul className={s.operators}>
            {operatorAtoms.map((operatorAtom) => (
              <AtomRenderer
                atom={operatorAtom}
                key={operatorAtom.toString()}
                render={(operator, { onChange }) => (
                  <Sortable
                    id={operator.id}
                    key={operator.id}
                    data={{
                      type: 'operator',
                      container: baseGroup.id,
                    }}
                  >
                    {(attrs) => (
                      <OperatorItem
                        operator={operator}
                        onChange={onChange}
                        onRemove={() =>
                          edit(() => {
                            dispatchOperators({
                              type: 'remove',
                              atom: operatorAtom,
                            })
                            return {
                              action: 'remove-operator',
                              desc: i18n.actions.editor2.delete_operator,
                            }
                          })
                        }
                        {...attrs}
                      />
                    )}
                  </Sortable>
                )}
              />
            ))}
          </ul>
        </SortableContext>
        {operatorAtoms.length === 0 && (
          <div className={s.empty}>
            {active ? (
              t.components.editor2.GroupItem.select_operator_from_list
            ) : (
              <ul className={s.guide}>
                {t.components.editor2.GroupItem.guide.split('|').map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Droppable>
      <div className={s.footer}>
        <div
          className={s.actions}
          ref={actionContainerRef}
          style={{
            minWidth: active ? actionContainerInitialWidthRef.current : undefined,
          }}
        >
          <Button
            minimal
            icon={<Icon icon={active ? Check : Crosshair} />}
            className={s.groupAction}
            onClick={() => {
              // 进入编辑模式时会少一个按钮，所以要把宽度固定住，防止布局突然变化
              if (!active && actionContainerRef.current) {
                const rect = actionContainerRef.current.getBoundingClientRect()
                actionContainerInitialWidthRef.current = rect.width
              }
              setActive(!active)
            }}
          >
            {active ? t.components.editor2.GroupItem.finish : t.components.editor2.GroupItem.quick_edit}
          </Button>
          {!active && (
            <OperatorSelect
              pickedOperatorsAtom={baseGroup.opersAtom}
              onSelect={(name, { operatorId }) => {
                if (operatorId) {
                  addOperatorById(operatorId, baseGroup.id)
                } else {
                  addOperatorByName(name, baseGroup.id)
                }
              }}
            >
              <Button
                minimal
                className={s.groupAction}
                icon={<Icon icon={Plus} />}
                text={t.components.editor2.GroupItem.add_operator}
              />
            </OperatorSelect>
          )}
        </div>
      </div>
    </Card>
  )
})
GroupItem.displayName = 'GroupItem'

const GroupTitle = memo(({ baseGroupAtom }: GroupItemProps) => {
  const t = useTranslation()
  const edit = useEdit()
  const favGroups = useAtomValue(editorFavGroupsAtom)
  const [baseGroup, setBaseGroup] = useAtom(baseGroupAtom)
  const id = baseGroup.id
  const applyFavoriteGroup = useApplyFavoriteGroup()
  const [isNewlyAdded, setIsNewlyAdded] = useActiveState(editorAtoms.newlyAddedGroupIdAtom as any, id)
  const [confirming, setConfirming] = useState(false)
  const titleInputRef = useRef<HTMLInputElement>(null)
  const pendingFavGroup = useRef<WithId<FavGroup> | undefined>()

  const fuse = useMemo(() => {
    return new Fuse(favGroups, {
      keys: ['name'],
      threshold: 0.3,
    })
  }, [favGroups])

  useEffect(() => {
    if (isNewlyAdded) {
      titleInputRef.current?.focus()
      setIsNewlyAdded(false)
    }
  }, [isNewlyAdded, setIsNewlyAdded])

  const { debouncedQuery, updateQuery, onOptionMouseDown } = useDebouncedQuery({
    query: baseGroup.name,
    onQueryChange(query) {
      edit(() => {
        setBaseGroup((prev) => ({ ...prev, name: query }))
        return {
          action: 'set-group-name',
          desc: i18n.actions.editor2.set_group_name,
          squashBy: id,
        }
      })
    },
  })

  const filteredItems = useMemo(
    () => (debouncedQuery ? fuse.search(debouncedQuery).map((el) => el.item) : favGroups),
    [favGroups, fuse, debouncedQuery],
  )

  const setFromFavorite = useAtomCallback(
    useCallback(
      (get, set, mode: 'determine' | 'append' | 'overwrite') => {
        if (!pendingFavGroup.current) return
        const baseGroupAtoms = get(editorAtoms.baseGroupAtoms)
        const index = baseGroupAtoms.indexOf(baseGroupAtom)
        const groupAtom = get(editorAtoms.groupAtoms)[index]
        if (!groupAtom) return

        try {
          applyFavoriteGroup(groupAtom, pendingFavGroup.current, mode)
        } catch (e) {
          if (e instanceof FavoriteGroupOperatorsConflictError) {
            setConfirming(true)
          } else {
            console.warn(e)
          }
        }
      },
      [applyFavoriteGroup, baseGroupAtom],
    ),
  )

  return (
    <>
      <Suggest<(typeof favGroups)[0]>
        className={s.title}
        items={favGroups}
        itemListPredicate={() => filteredItems}
        resetOnQuery={false}
        query={baseGroup.name}
        onQueryChange={(query) => updateQuery(query, false)}
        itemRenderer={(item, { handleClick, handleFocus, modifiers }) => (
          <MenuItem
            roleStructure="listoption"
            key={item.id}
            active={modifiers.active}
            text={item.name}
            labelElement={
              <div className={s.count}>
                <Icon icon={UserIcon} size={12} />
                {item.opers?.length ?? 0}
              </div>
            }
            onClick={handleClick}
            onFocus={handleFocus}
            onMouseDown={onOptionMouseDown}
          />
        )}
        inputValueRenderer={() => baseGroup.name}
        onItemSelect={(item) => {
          pendingFavGroup.current = item
          setFromFavorite('determine')
        }}
        noResults={
          <MenuItem
            disabled
            text={
              favGroups.length
                ? t.components.editor2.GroupItem.no_matching_groups
                : t.components.editor2.GroupItem.no_fav_groups
            }
          />
        }
        inputProps={{
          inputClassName: s.name,
          placeholder: t.components.editor2.GroupItem.group_name + '*',
          inputRef: titleInputRef,
        }}
        popoverProps={{
          minimal: true,
        }}
      />
      <Dialog isOpen={confirming} className={dialog.alert} onClose={() => setConfirming(false)}>
        <div className={dialog.alertBody}>
          <Icon icon={Info} size={40} />
          <div className={dialog.alertContents}>{t.components.editor2.GroupItem.replace_existing_operators}</div>
        </div>
        <div className={dialog.alertFooter}>
          <Button
            intent="primary"
            text={t.components.editor2.GroupItem.append}
            onClick={() => {
              setFromFavorite('append')
              setConfirming(false)
            }}
          />
          <Button
            intent="primary"
            text={t.components.editor2.GroupItem.overwrite}
            onClick={() => {
              setFromFavorite('overwrite')
              setConfirming(false)
            }}
          />
          <Button text={t.common.cancel} onClick={() => setConfirming(false)} />
        </div>
      </Dialog>
    </>
  )
})
GroupTitle.displayName = 'GroupTitle'

const GroupIssues: FC<{ id: string }> = ({ id }) => {
  const errors = useEntityErrors(id)
  const warnings = useEntityWarnings(id)

  return (
    <IssuesDisplay
      className={s.groupIssues}
      errors={errors?.map(({ message, fieldLabel }) => (fieldLabel ? fieldLabel + ': ' : '') + message)}
      warnings={warnings?.map(({ message, fieldLabel }) => (fieldLabel ? fieldLabel + ': ' : '') + message)}
    />
  )
}
