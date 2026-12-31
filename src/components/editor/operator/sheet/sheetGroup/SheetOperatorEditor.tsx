import { Button } from 'components/ui/Button'
import { Card, H6 } from 'components/ui/Display'
import { Collapse } from 'components/ui/Dialog'
import { Icon } from 'components/ui/Icon'
import { Popover } from 'components/ui/Popover'
import { ArrowUpLeft, MousePointerClick, Plus, User as UserIcon, Users } from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { FC, FormEvent, ReactNode, useState } from 'react'

import { getLocalizedOperatorName, matchOperatorIdentity } from 'models/operator'

import { languageAtom, useTranslation } from '../../../../../i18n/i18n'
import { OperatorAvatar } from '../../../../OperatorAvatar'
import { Group, Operator } from '../../EditorSheet'
import { SheetContainerSkeleton, SheetContainerSkeletonProps } from '../SheetContainerSkeleton'
import { OperatorNoData } from '../SheetNoneData'
import { useSheet } from '../SheetProvider'
import { CollapseButton } from './CollapseButton'
import s from '../SheetGroup.module.css'
import sheet from '../EditorSheet.module.css'

export const SheetOperatorEditor: FC<Group> = (group) => {
  const t = useTranslation()

  return (
    <Popover className={s.editorTrigger} content={<SheetOperatorEditorForm {...group} />} placement="top">
      <Card
        className={s.addMember}
        interactive
        title={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.edit_operator_info}
      >
        <Icon icon={Plus} size={30} />
      </Card>
    </Popover>
  )
}

const SheetOperatorEditorForm: FC<Group> = ({ _id, name, opers = [] }) => {
  const t = useTranslation().components.editor.operator.sheet.sheetGroup.SheetOperatorEditor
  const language = useAtomValue(languageAtom)
  const { existedOperators, existedGroups, submitGroupInSheet } = useSheet()
  const [selectedOperators, setSelectedOperators] = useState(opers)
  const otherGroups = existedGroups.filter((group) => group._id !== _id && group.opers?.length)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submitGroupInSheet({ _id, name, opers: selectedOperators })
  }

  const hasMember = (option: Operator) => selectedOperators.some((item) => matchOperatorIdentity(item, option))
  const choices = (options: Operator[] = []) => (
    <div className={s.options}>
      {options.map((option) => {
        const selected = selectedOperators.some((item) => item._id === option._id)
        const blocked = !selected && hasMember(option)
        return (
          <Card
            key={option._id}
            interactive={!blocked && !selected}
            className={clsx(sheet.operator, s.option)}
            data-selected={selected || undefined}
            onClick={() => {
              if (blocked) return
              setSelectedOperators(
                selected ? selectedOperators.filter((item) => item._id !== option._id) : [...selectedOperators, option],
              )
            }}
          >
            <OperatorAvatar identity={option} name={option.name} size="large" />
            <button type="button" aria-pressed={selected} disabled={blocked} className={sheet.operatorName}>
              {getLocalizedOperatorName(option.name, language)}
            </button>
          </Card>
        )
      })}
    </div>
  )

  return (
    <SheetContainerSkeleton title={t.select_operator} icon={MousePointerClick}>
      <form className={s.editor} onSubmit={onSubmit}>
        <div className={s.editorScroll}>
          <OperatorSelectorSkeleton icon={UserIcon} title={t.selected_operators} collapseDisabled={!opers.length}>
            {choices(opers)}
          </OperatorSelectorSkeleton>
          <OperatorSelectorSkeleton
            icon={UserIcon}
            title={t.unselected_operators}
            collapseDisabled={!existedOperators.length}
          >
            {choices(existedOperators)}
          </OperatorSelectorSkeleton>
          <OperatorSelectorSkeleton
            icon={Users}
            title={t.operators_in_other_groups}
            collapseDisabled={!otherGroups?.length}
          >
            {otherGroups.map(({ _id, name: otherGroupName, opers }) => (
              <div key={_id}>
                <div className={s.otherGroup}>
                  <H6 className={s.otherGroupName}>{otherGroupName}</H6>
                  <Button
                    minimal
                    icon={ArrowUpLeft}
                    title={t.select_all}
                    disabled={opers?.every(hasMember)}
                    onClick={() =>
                      setSelectedOperators([...selectedOperators, ...(opers ?? []).filter((op) => !hasMember(op))])
                    }
                  />
                </div>
                {choices(opers)}
              </div>
            ))}
          </OperatorSelectorSkeleton>
        </div>
        <div className={s.editorActions}>
          <Button text={t.confirm} data-dismiss-popover="" type="submit" />
          <Popover
            content={
              <div className={s.resetPrompt}>
                <p>{t.unsaved_data_warning}</p>
                <Button
                  type="reset"
                  text={t.continue}
                  onClick={() => setSelectedOperators(opers)}
                  className={s.confirmReset}
                  data-dismiss-popover=""
                />
                <Button text={t.cancel} data-dismiss-popover="" />
              </div>
            }
            placement="top"
          >
            <Button intent={'danger'} className={s.reset} text={t.reset} />
          </Popover>
        </div>
      </form>
    </SheetContainerSkeleton>
  )
}

const OperatorSelectorSkeleton: FC<{
  collapseDisabled: boolean
  title: SheetContainerSkeletonProps['title']
  icon: SheetContainerSkeletonProps['icon']
  children: ReactNode
}> = ({ children, collapseDisabled, ...sheetContainerSkeletonProps }) => {
  const [isOpen, setIsOpen] = useState(true)

  return (
    <SheetContainerSkeleton
      {...sheetContainerSkeletonProps}
      mini
      className={s.selector}
      rightOptions={
        <CollapseButton isCollapse={isOpen} onClick={() => setIsOpen((prev) => !prev)} disabled={collapseDisabled} />
      }
    >
      {collapseDisabled ? (
        <OperatorNoData />
      ) : (
        <Collapse isOpen={isOpen} className={s.selectorBody}>
          {children}
        </Collapse>
      )}
    </SheetContainerSkeleton>
  )
}
