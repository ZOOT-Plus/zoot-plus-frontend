import { Card } from 'components/ui/Display'
import { useAtomValue } from 'jotai'
import { FC } from 'react'

import { useTranslation } from '../../../../../i18n/i18n'
import { editorFavGroupsAtom, useApplyFavoriteGroup, useFavoriteGroupControls } from '../../../core/models/favorite'
import { SheetOperatorDetails, UnpinButton } from './SheetOperatorItem'
import s from './FavGroupList.module.css'

export const FavGroupList: FC = () => {
  const t = useTranslation()
  const favGroups = useAtomValue(editorFavGroupsAtom)
  const { removeFavoriteGroup } = useFavoriteGroupControls()
  const applyFavoriteGroup = useApplyFavoriteGroup()

  return (
    <section className={s.favorites}>
      <h3 className={s.heading}>{t.components.editor.operator.sheet.SheetGroup.favorite_groups}</h3>
      <div className={s.groups}>
        {favGroups.map((group) => (
          <Card
            key={group.id}
            interactive
            onClick={() => applyFavoriteGroup(null, group, 'determine')}
            className={s.group}
          >
            <UnpinButton onRemove={() => removeFavoriteGroup(group.id)} />
            <div className={s.title}>
              <button type="button" className={s.name}>
                {group.name}
              </button>
            </div>
            <div className={s.members}>
              {group.opers?.length ? (
                group.opers.map((operator, index) => (
                  <div key={index} className={s.member}>
                    <SheetOperatorDetails operator={operator} showSkill />
                  </div>
                ))
              ) : (
                <div className={s.empty}>{t.components.editor2.OperatorEditor.no_operators}</div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </section>
  )
}
