import { Icon } from 'components/ui/Icon'
import { MenuItem } from 'components/ui/Menu'
import { Highlighter, Users } from 'lucide-react'
import Fuse from 'fuse.js/basic'
import { useAtomValue } from 'jotai'
import { partition } from 'lodash-es'
import { FC, useMemo } from 'react'

import { languageAtom, useTranslation } from '../../../i18n/i18n'
import { CopilotDocV1 } from '../../../models/copilot.schema'
import { OPERATORS, OperatorInfo, identityFromInfo, matchOperatorIdentity } from '../../../models/operator'
import { OperatorAvatar } from '../../OperatorAvatar'
import { Suggest } from '../../Suggest'
import { EditorOperator } from '../core/editor-state'

interface LegacyOperatorNameProps {
  value: CopilotDocV1.OperatorIdentity
  onChange: (identity: CopilotDocV1.OperatorIdentity) => void
  groups?: Array<Pick<CopilotDocV1.Group, 'name'> & { id?: string }>
  operators?: Array<Pick<EditorOperator, 'name'>>
}

interface OperatorChoice extends OperatorInfo {
  kind: 'operator'
  identity: CopilotDocV1.OperatorIdentity
}

interface GroupChoice {
  kind: 'group'
  id: string
  name: string
}

interface CustomChoice {
  kind: 'custom'
  name: string
}

type LegacyPerformerItem = OperatorChoice | GroupChoice | CustomChoice

const operatorChoices: OperatorChoice[] = OPERATORS.map((operator) => ({
  ...operator,
  kind: 'operator',
  identity: identityFromInfo(operator),
}))

export const LegacyOperatorName: FC<LegacyOperatorNameProps> = ({ value, onChange, groups, operators }) => {
  const t = useTranslation()
  const language = useAtomValue(languageAtom)
  const entityName = groups
    ? t.components.editor.operator.EditorOperator.operator_or_group
    : t.components.editor.operator.EditorOperator.operator

  const groupChoices = useMemo<GroupChoice[]>(
    () =>
      groups?.map((group, index) => ({ kind: 'group', id: group.id || `${group.name}-${index}`, name: group.name })) ||
      [],
    [groups],
  )
  const items = useMemo<LegacyPerformerItem[]>(() => {
    if (!operators?.length) return [...groupChoices, ...operatorChoices]
    const [selected, remaining] = partition(operatorChoices, ({ identity }) =>
      operators.some((operator) => matchOperatorIdentity(operator, identity)),
    )
    return [...groupChoices, ...selected, ...remaining]
  }, [groupChoices, operators])

  const fuse = useMemo(
    () => new Fuse(items, { keys: ['name', 'name_en', 'alias', 'alt_name'], threshold: 0.3 }),
    [items],
  )
  const selectedItem = value.name
    ? (items.find((item) =>
        item.kind === 'operator'
          ? matchOperatorIdentity(item.identity, value)
          : !value.role && item.name === value.name,
      ) ?? { kind: 'custom' as const, name: value.name })
    : null
  const displayName = (item: LegacyPerformerItem) => {
    if (item.kind !== 'operator') return item.name
    const name = language === 'en' && item.name_en ? item.name_en : item.name
    const { role } = item.identity
    return role ? `${name} (${t.models.operator.role[role] || role})` : name
  }

  return (
    <Suggest<LegacyPerformerItem>
      items={items}
      itemListPredicate={(query) => (query ? fuse.search(query).map((result) => result.item) : items)}
      onReset={() => onChange({ name: '' })}
      itemRenderer={(item, { handleClick, handleFocus, id, modifiers, ref }) => (
        <MenuItem
          id={id}
          ref={ref}
          roleStructure="listoption"
          key={item.kind === 'custom' ? item.name : `${item.kind}-${item.id}`}
          text={displayName(item)}
          icon={
            item.kind === 'operator' ? (
              <OperatorAvatar id={item.id} size="small" />
            ) : item.kind === 'group' ? (
              <Icon icon={Users} size={20} />
            ) : undefined
          }
          onClick={handleClick}
          onFocus={handleFocus}
          active={modifiers.active}
          disabled={modifiers.disabled}
        />
      )}
      onItemSelect={(item) => onChange(item.kind === 'operator' ? item.identity : { name: item.name })}
      selectedItem={selectedItem}
      inputValueRenderer={displayName}
      createNewItemFromQuery={(query) => ({ kind: 'custom', name: query })}
      createNewItemRenderer={(query, active, handleClick) => (
        <MenuItem
          key="create-new-item"
          roleStructure="listoption"
          text={t.components.editor.operator.EditorOperator.use_custom_name({ entityName, query })}
          icon={Highlighter}
          onClick={handleClick}
          active={active}
        />
      )}
      noResults={
        <MenuItem disabled text={t.components.editor.operator.EditorOperator.no_matching_entity({ entityName })} />
      }
      inputProps={{
        placeholder: t.components.editor.operator.EditorOperator.entity_name({ entityName }),
        large: true,
      }}
      popoverProps={{ placement: 'bottom-start' }}
    />
  )
}
