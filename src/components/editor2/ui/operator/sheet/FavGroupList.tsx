import { Button, Card } from '@blueprintjs/core'

import { useAtom } from 'jotai'
import { FC } from 'react'

import { i18n, useTranslation } from '../../../../../i18n/i18n'
import { CopilotDocV1 } from '../../../../../models/copilot.schema'
import { getOperatorConfig, useLocalizedOperatorName } from '../../../../../models/operator'
import { OperatorAvatar } from '../../../../OperatorAvatar'
import { AppToaster } from '../../../../Toaster'
import { editorAtoms, useEdit } from '../../../core/editor-state'
import { createGroup } from '../../../core/models/group'
import { createOperator } from '../../../core/models/operator'
import { editorFavGroupsAtom } from '../../../core/models/favorite'
import { OperatorLevelBadge, SheetOperatorSkillAbout } from './SheetOperatorItem'

export const FavGroupList: FC = () => {
  const t = useTranslation()
  const [favGroups, setFavGroups] = useAtom(editorFavGroupsAtom)
  const edit = useEdit()

  const addGroup = (group: (typeof favGroups)[number]) => {
    edit((_, set) => {
      const newGroup = createGroup({ name: group.name })
      newGroup.opers = group.opers?.map((operator) => createOperator(getOperatorConfig(operator), false)) ?? []
      set(editorAtoms.groups, (prev) => [...prev, newGroup])

      return {
        action: 'add-group',
        desc: i18n.actions.editor2.add_group,
      }
    })
  }

  return (
    <section className="mt-4 border-t border-gray-200 pt-3 dark:border-gray-700">
      <h3 className="mb-2 px-1 text-xs font-semibold text-gray-500">
        {t.components.editor.operator.sheet.SheetGroup.favorite_groups}
      </h3>
      <div className="flex flex-wrap items-start gap-2">
        {favGroups.map((group) => (
          <Card
            key={group.id}
            interactive
            onClick={() => addGroup(group)}
            className="!p-0 relative inline-flex max-w-full w-fit flex-col overflow-hidden !rounded-none shadow-sm hover:!shadow"
          >
            <Button
              minimal
              small
              icon="pin"
              className="absolute right-1 top-1 z-10 -rotate-45"
              title={t.components.editor2.OperatorItem.remove_from_favorites}
              onClick={(event) => {
                event.stopPropagation()
                setFavGroups((prev) => prev.filter((fav) => fav.id !== group.id))
                AppToaster.show({
                  message: t.components.editor2.OperatorItem.removed_from_favorites,
                  intent: 'success',
                })
              }}
            />
            <div className="min-w-0 px-3 py-2 text-base font-bold italic text-slate-400">
              <span className="block truncate">{group.name}</span>
            </div>
            <div className="flex max-w-full flex-wrap gap-2 px-3 pb-3">
              {group.opers?.length ? (
                group.opers.map((operator, index) => (
                  <FavGroupOperatorItem key={`${operator.name}-${index}`} operator={operator} />
                ))
              ) : (
                <EmptyFavGroupOperatorItem label={t.components.editor2.OperatorEditor.no_operators} />
              )}
            </div>
          </Card>
        ))}
      </div>
    </section>
  )
}

const FavGroupOperatorItem: FC<{ operator: CopilotDocV1.Operator }> = ({ operator }) => (
  <div className="flex h-32 w-32 shrink-0 flex-col items-center justify-center gap-2 border border-gray-200 px-2 py-3 dark:border-gray-600">
    <div className="relative">
      <OperatorAvatar
        className="!h-12 !w-12 shrink-0"
        identity={operator}
        name={operator.name}
        size="large"
        sourceSize={96}
      />
      <OperatorLevelBadge requirements={operator.requirements} />
    </div>
    <p className="max-w-full break-words text-center text-xs font-bold leading-tight">
      {useLocalizedOperatorName(operator.name)}
    </p>
    <SheetOperatorSkillAbout operator={operator} />
  </div>
)

const EmptyFavGroupOperatorItem: FC<{ label: string }> = ({ label }) => (
  <div className="flex h-32 w-32 shrink-0 items-center justify-center border border-dashed border-gray-200 px-2 py-3 text-center text-[11px] font-semibold text-gray-400 dark:border-gray-600 dark:text-gray-500">
    {label}
  </div>
)
