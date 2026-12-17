import { Card } from '@blueprintjs/core'

import { useAtomValue } from 'jotai'
import { FC } from 'react'

import { useTranslation } from '../../../../../i18n/i18n'
import { editorFavGroupsAtom, useApplyFavoriteGroup, useFavoriteGroupControls } from '../../../core/models/favorite'
import { SheetOperatorDetails, UnpinButton } from './SheetOperatorItem'

export const FavGroupList: FC = () => {
  const t = useTranslation()
  const favGroups = useAtomValue(editorFavGroupsAtom)
  const { removeFavoriteGroup } = useFavoriteGroupControls()
  const applyFavoriteGroup = useApplyFavoriteGroup()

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
            onClick={() => applyFavoriteGroup(null, group, 'determine')}
            className="!p-0 relative inline-flex max-w-full w-fit flex-col overflow-hidden !rounded-none shadow-sm hover:!shadow"
          >
            <UnpinButton onRemove={() => removeFavoriteGroup(group.id)} />
            <div className="min-w-0 px-3 py-2 text-base font-bold italic text-slate-400">
              <span className="block truncate">{group.name}</span>
            </div>
            <div className="flex max-w-full flex-wrap gap-2 px-3 pb-3">
              {group.opers?.length ? (
                group.opers.map((operator, index) => (
                  <div
                    key={index}
                    className="flex h-32 w-32 shrink-0 flex-col items-center justify-center gap-2 border border-gray-200 px-2 py-3 dark:border-gray-600"
                  >
                    <SheetOperatorDetails operator={operator} showSkill />
                  </div>
                ))
              ) : (
                <div className="flex h-32 w-32 shrink-0 items-center justify-center border border-dashed border-gray-200 px-2 py-3 text-center text-[11px] font-semibold text-gray-400 dark:border-gray-600 dark:text-gray-500">
                  {t.components.editor2.OperatorEditor.no_operators}
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </section>
  )
}
