import { Button, Card, Classes, Collapse, H6, Icon, Intent, PopoverNext } from '@blueprintjs/core'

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

export type SheetOperatorEditorProp = Group

export const SheetOperatorEditor: FC<SheetOperatorEditorProp> = ({ ...SheetOperatorEditorFormProps }) => {
  const t = useTranslation()

  return (
    <PopoverNext
      className="w-full"
      content={<SheetOperatorEditorForm {...SheetOperatorEditorFormProps} />}
      placement="top"
    >
      <Card
        className="flex items-center justify-center"
        interactive
        title={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.edit_operator_info}
      >
        <Icon icon="plus" size={30} />
      </Card>
    </PopoverNext>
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
      icon="select"
    >
      <form className="mt-3" onSubmit={onSubmit}>
        <div className="max-h-96 overflow-y-auto overflow-x-hidden">
          <OperatorSelectorSkeleton
            icon="person"
            title={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.selected_operators}
            collapseDisabled={!opers.length}
          >
            <OperatorSelectorItem {...{ selectedOperators, setSelectedOperators, opers }} />
          </OperatorSelectorSkeleton>
          <OperatorSelectorSkeleton
            icon="person"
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
            icon="people"
            title={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.operators_in_other_groups}
            collapseDisabled={!otherGroups?.length}
          >
            {otherGroups.map(({ _id, name: otherGroupName, opers }) => (
              <div key={_id}>
                <div className="flex flex-row-reverse items-center">
                  <H6 className="p-0 m-0">{otherGroupName}</H6>
                  <Button
                    minimal
                    icon="arrow-top-left"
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
        <div className="flex p-0.5">
          <Button
            text={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.confirm}
            className={Classes.POPOVER_DISMISS}
            type="submit"
          />
          <PopoverNext
            captureDismiss
            content={
              <div className="flex items-center">
                <p>{t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.unsaved_data_warning}</p>
                <Button
                  type="reset"
                  text={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.continue}
                  onClick={onReset}
                  className={clsx(Classes.POPOVER_DISMISS, 'mx-1')}
                />
                <Button
                  text={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.cancel}
                  className={Classes.POPOVER_DISMISS}
                />
              </div>
            }
            placement="top"
          >
            <Button
              intent={Intent.DANGER}
              className="ml-1"
              text={t.components.editor.operator.sheet.sheetGroup.SheetOperatorEditor.reset}
            />
          </PopoverNext>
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
    <div className="flex flex-wrap">
      {opers?.map((operator) => {
        const { name, _id } = operator
        const selected = selectedOperators.some((item) => item._id === _id)
        return (
          <Card
            key={_id}
            interactive={!selected}
            className={clsx(
              selected && 'scale-90 bg-gray-200',
              'w-1/4 p-0.5 flex flex-col items-center cursor-pointer',
            )}
            onClick={() => {
              setSelectedOperators((prev) => (selected ? prev.filter((item) => item._id !== _id) : [...prev, operator]))
            }}
          >
            <OperatorAvatar identity={operator} name={name} size="large" />
            <p className="mt-1 font-bold leading-tight text-center break-words">
              {getLocalizedOperatorName(name, language)}
            </p>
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
      className="w-96"
      rightOptions={
        <CollapseButton isCollapse={isOpen} onClick={() => setIsOpen((prev) => !prev)} disabled={collapseDisabled} />
      }
    >
      {collapseDisabled ? (
        <OperatorNoData />
      ) : (
        <Collapse isOpen={isOpen} className="m-0.5">
          {children}
        </Collapse>
      )}
    </SheetContainerSkeleton>
  )
}
