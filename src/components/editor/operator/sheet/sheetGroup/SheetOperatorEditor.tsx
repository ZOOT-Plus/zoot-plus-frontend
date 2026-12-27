import { Button } from 'components/ui/Button'
import { Card, H6 } from 'components/ui/Display'
import { Collapse } from 'components/ui/Dialog'
import { Icon } from 'components/ui/Icon'
import { Popover } from 'components/ui/Popover'
import { ArrowUpLeft, MousePointerClick, Plus, User as UserIcon, Users } from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { Dispatch, FC, FormEvent, ReactNode, SetStateAction, useState } from 'react'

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

export type SheetOperatorEditorProp = Group

export const SheetOperatorEditor: FC<SheetOperatorEditorProp> = ({ ...SheetOperatorEditorFormProps }) => {
  const t = useTranslation()

  return (
    <Popover
      className={s.editorTrigger}
      content={<SheetOperatorEditorForm {...SheetOperatorEditorFormProps} />}
      placement="top"
    >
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
  const t = useTranslation()
  const { existedOperators, existedGroups, submitGroupInSheet } = useSheet()
  const [selectedOperators, setSelectedOperators] = useState(opers)
  const otherGroups = existedGroups.filter((group) => group._id !== _id && group.opers?.length)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submitGroupInSheet({ _id, name, opers: selectedOperators })
  }

  const onReset = () => setSelectedOperators(opers)

  return (
    <SheetContainerSkeleton
      title={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.select_operator}
      icon={MousePointerClick}
    >
      <form className={s.editor} onSubmit={onSubmit}>
        <div className={s.editorScroll}>
          <OperatorSelectorSkeleton
            icon={UserIcon}
            title={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.selected_operators}
            collapseDisabled={!opers.length}
          >
            <OperatorSelectorItem {...{ selectedOperators, setSelectedOperators, opers }} />
          </OperatorSelectorSkeleton>
          <OperatorSelectorSkeleton
            icon={UserIcon}
            title={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.unselected_operators}
            collapseDisabled={!existedOperators.length}
          >
            <OperatorSelectorItem
              {...{
                selectedOperators,
                setSelectedOperators,
                opers: existedOperators,
              }}
            />
          </OperatorSelectorSkeleton>
          <OperatorSelectorSkeleton
            icon={Users}
            title={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.operators_in_other_groups}
            collapseDisabled={!otherGroups?.length}
          >
            {otherGroups.map(({ _id, name: otherGroupName, opers }) => (
              <div key={_id}>
                <div className={s.otherGroup}>
                  <H6 className={s.otherGroupName}>{otherGroupName}</H6>
                  <Button
                    minimal
                    icon={ArrowUpLeft}
                    title={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.select_all}
                    onClick={() =>
                      setSelectedOperators((prev) => [
                        ...prev,
                        ...(opers ?? []).filter((op) => !prev.some((item) => matchOperatorIdentity(item, op))),
                      ])
                    }
                  />
                </div>
                <OperatorSelectorItem
                  {...{
                    selectedOperators,
                    setSelectedOperators,
                    opers,
                  }}
                />
              </div>
            ))}
          </OperatorSelectorSkeleton>
        </div>
        <div className={s.editorActions}>
          <Button
            text={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.confirm}
            data-dismiss-popover=""
            type="submit"
          />
          <Popover
            content={
              <div className={s.resetPrompt}>
                <p>{t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.unsaved_data_warning}</p>
                <Button
                  type="reset"
                  text={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.continue}
                  onClick={onReset}
                  className={s.confirmReset}
                  data-dismiss-popover=""
                />
                <Button
                  text={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.cancel}
                  data-dismiss-popover=""
                />
              </div>
            }
            placement="top"
          >
            <Button
              intent={'danger'}
              className={s.reset}
              text={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.reset}
            />
          </Popover>
        </div>
      </form>
    </SheetContainerSkeleton>
  )
}

const OperatorSelectorItem: FC<{
  selectedOperators: Operator[]
  setSelectedOperators: Dispatch<SetStateAction<Operator[]>>
  opers: Group['opers']
}> = ({ selectedOperators, setSelectedOperators, opers }) => {
  const language = useAtomValue(languageAtom)

  return (
    <div className={s.options}>
      {opers?.map((operator) => {
        const { name, _id } = operator
        const selected = selectedOperators.some((item) => item._id === _id)
        return (
          <Card
            key={_id}
            interactive={!selected}
            className={clsx(sheet.operator, s.option)}
            data-selected={selected || undefined}
            onClick={() => {
              setSelectedOperators((prev) => (selected ? prev.filter((item) => item._id !== _id) : [...prev, operator]))
            }}
          >
            <OperatorAvatar identity={operator} name={name} size="large" />
            <p className={sheet.operatorName}>{getLocalizedOperatorName(name, language)}</p>
          </Card>
        )
      })}
    </div>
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
