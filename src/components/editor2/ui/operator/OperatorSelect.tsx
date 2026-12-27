import { Classes, Icon, MenuDivider, MenuItem } from '@blueprintjs/core'

import clsx from 'clsx'
import Fuse from 'fuse.js'
import { Atom, PrimitiveAtom, atom, useAtomValue } from 'jotai'
import { selectAtom } from 'jotai/utils'
import { isEqual } from 'lodash-es'

import { FC, ReactNode, memo, useCallback, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { languageAtom, useTranslation } from '../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../models/copilot.schema'
import {
  OPERATORS,
  OperatorInfo,
  findOperatorsByIdentity,
  getLocalizedOperatorName,
  identityFromInfo,
  matchOperatorIdentity,
} from '../../../../models/operator'
import { useDebouncedQuery } from '../../../../utils/useDebouncedQuery'
import { OperatorAvatar } from '../../../OperatorAvatar'
import { Select } from '../../../Select'
import { editorAtoms } from '../../core/editor-state'

const operatorIdentitiesAtom = selectAtom(
  editorAtoms.operators,
  (operators): CopilotDocV1.OperatorIdentity[] => operators.map((op) => ({ name: op.name, role: op.role })),
  (a, b) => isEqual(a, b),
)
const groupNamesAtom = selectAtom(
  editorAtoms.groups,
  (groups) => groups.map((g) => g.name),
  (a, b) => a.join() === b.join(),
)
// 不需要某个 atom 时用来占位，避免不必要的渲染
const dummyArrayAtom = atom<CopilotDocV1.OperatorIdentity[]>([])

interface OperatorSelectProps {
  className?: string
  /** 是否在列表的最上方显示可用的干员和干员组 */
  showCandidates?: boolean
  /** 添加干员时只禁用目标列表内已有的干员。动作选择器不受限制。 */
  pickedOperatorsAtom?: Atom<CopilotDocV1.OperatorIdentity[]>
  /** operatorId 的优先级高于 value，如果 operatorId 存在，则会忽略 value */
  operatorId?: string
  value?: string
  onSelect?: (value: string, info: { operatorId?: string; role?: string }) => void
  focusAfterKeyboardSelect?: () => void
  children: ReactNode
}

export const OperatorSelect: FC<OperatorSelectProps> = memo(
  ({
    className,
    showCandidates,
    pickedOperatorsAtom,
    operatorId,
    value,
    onSelect,
    focusAfterKeyboardSelect,
    children,
  }) => {
    const language = useAtomValue(languageAtom)
    const t = useTranslation()
    const [isOpen, setIsOpen] = useState(false)
    const operatorIdentities = useAtomValue(isOpen ? (pickedOperatorsAtom ?? operatorIdentitiesAtom) : dummyArrayAtom)
    const groupNames = useAtomValue(
      isOpen && showCandidates ? groupNamesAtom : (dummyArrayAtom as unknown as PrimitiveAtom<string[]>),
    )

    type Item = {
      key: string
      isHeader?: boolean
      isGroup?: boolean
      operatorId?: string
      role?: string
      aliases?: string[]
      name_en?: string
      alt_name?: string
      name?: string
      value?: string
      picked?: boolean
    }
    const items: Item[] = useMemo(() => {
      if (!isOpen) return []

      const operatorItem = (info: OperatorInfo, picked?: boolean): Item => {
        const identity = identityFromInfo(info)
        return {
          key: info.id,
          operatorId: info.id,
          role: identity.role,
          name: getLocalizedOperatorName(info.name, language),
          value: info.name,
          name_en: info.name_en,
          alt_name: info.alt_name,
          // 每个拼音和首字母独立匹配，避免排在别名末尾的缩写被 Fuse 降权。
          aliases: info.alias.split(' '),
          picked: picked ?? operatorIdentities.some((op) => matchOperatorIdentity(op, identity)),
        }
      }

      if (!showCandidates) return OPERATORS.map((info) => operatorItem(info))

      const candidateOperators = operatorIdentities.map<Item>((identity) => {
        const info = findOperatorsByIdentity(identity)[0]
        if (info) return operatorItem(info, true)
        return {
          key: identity.name + identity.role,
          name: getLocalizedOperatorName(identity.name, language),
          value: identity.name,
          role: identity.role,
          picked: true,
        }
      })

      const nonCandidateOperators = (
        candidateOperators.length
          ? OPERATORS.filter((info) => !candidateOperators.some((picked) => picked.operatorId === info.id))
          : OPERATORS
      ).map((info) => operatorItem(info, false))

      const items: Item[] = [
        ...groupNames.map((name, index) => ({
          key: name + index,
          isGroup: true,
          name,
          value: name,
        })),
        ...candidateOperators,
      ]

      if (items.length > 0) {
        items.push({ key: '__header__', isHeader: true })
      }
      items.push(...nonCandidateOperators)
      return items
    }, [operatorIdentities, groupNames, isOpen, language, showCandidates])

    const fuse = useMemo(
      () =>
        new Fuse(items, {
          keys: ['value', 'name_en', 'aliases', 'alt_name'],
          threshold: 0.3,
        }),
      [items],
    )

    const { query, trimmedDebouncedQuery, updateQuery, onOptionMouseDown } = useDebouncedQuery()

    const search = useCallback(
      (text: string) => (text ? fuse.search(text).map((result) => result.item) : items),
      [items, fuse],
    )
    const results = useMemo(() => search(trimmedDebouncedQuery), [search, trimmedDebouncedQuery])
    // resetOnQuery 需要稳定的过滤函数，否则每次渲染都会把键盘高亮重置到首项。
    const filterItems = useCallback(() => results, [results])
    const activeItem = useRef<Item | null>(null)
    const keyboardSelect = useRef(false)
    const selectItem = (item: Item) => {
      if (item.value) onSelect?.(item.value, { operatorId: item.operatorId, role: item.role })
    }

    return (
      <Select<Item>
        query={query}
        className={clsx('inline', className)}
        onQueryChange={(query) => updateQuery(query, false)}
        items={items}
        itemDisabled={(item) => !!item.isHeader || !!(pickedOperatorsAtom && item.picked)}
        itemRenderer={(item, { handleClick, handleFocus, modifiers }) =>
          item.isHeader ? (
            <MenuDivider key={item.key} />
          ) : (
            <MenuItem
              roleStructure="listoption"
              className={clsx('py-0 items-center', modifiers.active && Classes.ACTIVE)}
              key={item.key}
              text={
                <div className="flex items-center gap-2">
                  {item.isGroup ? (
                    <OperatorAvatar
                      className="w-8 h-8 leading-3"
                      fallback={<Icon icon="people" size={20} className="align-middle" />}
                    />
                  ) : (
                    <OperatorAvatar
                      className="w-8 h-8 leading-3"
                      id={item.operatorId}
                      name={item.value}
                      fallback={item.name}
                    />
                  )}
                  {item.name}
                  {item.role && ` (${t.models.operator.role[item.role] || item.role})`}
                </div>
              }
              onClick={handleClick}
              onFocus={handleFocus}
              onMouseDown={onOptionMouseDown}
              selected={
                (operatorId ? operatorId === item.operatorId : value === item.value) ||
                (!!pickedOperatorsAtom && item.picked)
              }
              disabled={modifiers.disabled}
            />
          )
        }
        itemListPredicate={filterItems}
        onActiveItemChange={(item) => {
          activeItem.current = item
        }}
        createNewItemFromQuery={(query) => ({ key: '', value: query.trim() })}
        createNewItemRenderer={(query, active, handleClick) => (
          <MenuItem
            key="create-new-item"
            roleStructure="listoption"
            text={t.components.editor2.OperatorSelect.use_custom_name({
              name: query,
            })}
            className={clsx('py-0 items-center', active && Classes.ACTIVE)}
            icon="text-highlight"
            onClick={handleClick}
          />
        )}
        inputProps={{
          className: 'w-72 max-w-[85vw]',
          placeholder: pickedOperatorsAtom
            ? t.components.editor2.OperatorSelect.add_operator
            : t.components.editor2.OperatorSelect.search_operator,
          onKeyDown: (e) => {
            if (e.nativeEvent.isComposing) return
            // 让 Blueprint 在事件冒泡时按最新搜索结果移动高亮，而不是在旧列表上移动。
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              if (query.trim() !== trimmedDebouncedQuery) flushSync(updateQuery.flush)
              return
            }
            if (e.key !== 'Enter') return
            if (e.repeat) {
              e.stopPropagation()
              return
            }
            // Blueprint 在 keyup 选择高亮项，先应用尚未完成防抖的搜索。
            updateQuery.flush()
            const text = query.trim()
            if (!pickedOperatorsAtom || !text) return
            // 编队时连续添加，鼠标点选和动作目标仍按原方式关闭。
            const pending = text !== trimmedDebouncedQuery
            const matches = pending ? search(text) : results
            if (!matches.length) return
            const item = pending ? matches.find((item) => !item.picked) : activeItem.current
            if (!item && matches.some((match) => !match.picked)) return
            e.preventDefault()
            e.stopPropagation()
            // 全部已添加时不能把拼音当成自定义干员。
            if (item) {
              selectItem(item)
              updateQuery('', true)
            }
          },
        }}
        resetOnQuery
        resetOnClose
        resetOnSelect={true}
        popoverProps={{
          placement: 'bottom-start',
          onOpening: () => setIsOpen(true),
          onClosing: () => {
            // Blueprint 先在下一帧恢复按钮焦点，之后才可聚焦下一个输入框。
            if (keyboardSelect.current && focusAfterKeyboardSelect) requestAnimationFrame(focusAfterKeyboardSelect)
            keyboardSelect.current = false
          },
          onClosed: () => setIsOpen(false),
        }}
        onItemSelect={(item, event) => {
          keyboardSelect.current = !!item.value && event?.type === 'keyup'
          selectItem(item)
        }}
      >
        {children}
      </Select>
    )
  },
)
OperatorSelect.displayName = 'OperatorSelect'
