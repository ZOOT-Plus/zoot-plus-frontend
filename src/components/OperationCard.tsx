import s from './OperationCard.module.css'
import { Button } from 'components/ui/Button'
import { Tag } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Tooltip } from 'components/ui/Popover'
import { Check, Clipboard, Download, Eye, Plus, Star } from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { CopilotSetStatus } from 'zoot-plus-client'
import { copyShortCode, handleLazyDownloadJSON } from 'services/operation'

import { memo } from 'react'
import { OperationRating } from 'components/viewer/OperationRating'
import { CopilotType, type Level, type Operation } from 'models/operation'

import { languageAtom, useTranslation } from '../i18n/i18n'
import { createCustomLevel, findLevelByStageName } from '../models/level'
import { getLocalizedOperatorName } from '../models/operator'
import { PreviewCard } from './PreviewCard'
import { EDifficultyLevel } from './entity/ELevel'

interface OperationCardProps {
  operation: Operation
  selectable?: boolean
  selected?: boolean
  onAdd: (ids: number[]) => void
  onSelect: (operation: Operation, selected: boolean) => void
}

type PreviewProps = { operation: Operation; grid: boolean; levels: Level[] }

export const OperationCard = memo(({ operation, grid, levels, ...selection }: OperationCardProps & PreviewProps) => (
  <li className={grid ? s.item : s.row}>
    <OperationPreview operation={operation} grid={grid} levels={levels} />
    <CardActions operation={operation} {...selection} />
  </li>
))
OperationCard.displayName = 'OperationCard'

const OperationPreview = memo(({ operation, grid, levels }: PreviewProps) => {
  const t = useTranslation().components.OperationCard
  const { doc, stageName, difficulty } = operation.parsedContent
  const level = findLevelByStageName(levels, stageName) ?? createCustomLevel(stageName)
  return (
    <PreviewCard
      grid={grid}
      search={{ op: operation.id }}
      title={doc.title}
      description={doc.details}
      badges={
        <>
          {operation.type === CopilotType.VIDEO && (
            <Tag minimal intent="success" className={s.badge}>
              {t.type_video}
            </Tag>
          )}
          {operation.type === CopilotType.PRTS && (
            <Tag minimal className={s.status}>
              {t.type_prts}
            </Tag>
          )}
          {operation.status === CopilotSetStatus.Private && (
            <Tag minimal className={s.status}>
              {t.private}
            </Tag>
          )}
        </>
      }
      level={<EDifficultyLevel level={level} difficulty={difficulty} compact={grid} />}
      operators={
        <div className={s.crew}>
          <div className={s.operators}>{t.operators_and_groups}</div>
          <OperatorTags operation={operation} />
        </div>
      }
      stats={
        <>
          <div className={s.rating}>
            <Icon icon={Star} filled />
            <OperationRating className={s.score} operation={operation} layout="horizontal" />
          </div>
          <Tooltip content={t.views_count({ count: operation.views })}>
            <div className={s.views}>
              <Icon icon={Eye} className={s.metaIcon} />
              {operation.views}
            </div>
          </Tooltip>
        </>
      }
      time={operation.uploadTime}
      author={{ userId: operation.uploaderId, children: operation.uploader }}
    />
  )
})
OperationPreview.displayName = 'OperationPreview'

const OperatorTags = ({ operation }: { operation: Operation }) => {
  const t = useTranslation()
  const language = useAtomValue(languageAtom)
  const { opers, groups } = operation.parsedContent

  return opers?.length || groups?.length ? (
    <div>
      {opers?.map(({ name, skill }, index) => (
        <Tag key={index} className={s.operator}>
          {`${getLocalizedOperatorName(name, language)}${skill ? ' ' + skill : ''}`}
        </Tag>
      ))}
      {groups?.map(({ name, opers }, index) => (
        <Tooltip
          key={index}
          className={s.operator}
          placement="top"
          content={
            opers
              ?.map(
                ({ name, skill }) =>
                  `${getLocalizedOperatorName(name, language)}${skill === 0 ? '' : ' ' + (skill ?? 1)}`,
              )
              .join(', ') || t.components.OperationCard.no_operators
          }
        >
          <Tag>[{name}]</Tag>
        </Tooltip>
      ))}
    </div>
  ) : (
    <div className={s.empty}>{t.components.OperationCard.no_records}</div>
  )
}

const CardActions = ({ onAdd, operation, selected, selectable, onSelect }: OperationCardProps) => {
  const t = useTranslation()
  return selectable ? (
    <Button
      small
      minimal={!selected}
      outlined={!selected}
      intent="primary"
      className={s.actions}
      aria-label={t.components.OperationCard.select_job({ title: operation.parsedContent.doc.title })}
      aria-pressed={!!selected}
      icon={selected ? Check : <span data-icon="" className={s.emptyCheck} />}
      onClick={() => onSelect(operation, !selected)}
    />
  ) : (
    <div className={clsx(s.buttons, s.actions)}>
      <Tooltip placement="bottom" content={<div className={s.hint}>{t.components.OperationCard.download_json}</div>}>
        <Button
          small
          icon={Download}
          aria-label={t.components.OperationCard.download_json}
          onClick={() => handleLazyDownloadJSON(operation.id, operation.parsedContent.doc.title)}
        />
      </Tooltip>
      <Tooltip placement="bottom" content={<div className={s.hint}>{t.components.OperationCard.copy_secret_code}</div>}>
        <Button
          small
          icon={Clipboard}
          aria-label={t.components.OperationCard.copy_secret_code}
          onClick={() => copyShortCode({ id: operation.id, type: 'operation' })}
        />
      </Tooltip>
      <Tooltip placement="bottom" content={<div className={s.hint}>{t.components.OperationCard.add_to_job_set}</div>}>
        <Button
          small
          icon={Plus}
          aria-label={t.components.OperationCard.add_to_job_set}
          onClick={() => onAdd([operation.id])}
        />
      </Tooltip>
    </div>
  )
}
