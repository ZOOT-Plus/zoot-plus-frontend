import s from './OperationCard.module.css'
import { Button } from 'components/ui/Button'
import { Card, H4, H5, Tag } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Tooltip } from 'components/ui/Popover'
import { Check, Clipboard, Clock, Download, Eye, Plus, Star, UserRound } from 'lucide-react'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { CopilotSetStatus } from 'zoot-plus-client'
import { copyShortCode, handleLazyDownloadJSON } from 'services/operation'

import { RelativeTime } from 'components/RelativeTime'
import { AddToOperationSetButton } from 'components/operation-set/AddToOperationSet'
import { OperationRating } from 'components/viewer/OperationRating'
import { CopilotType, OpDifficulty, Operation } from 'models/operation'

import { useLevels } from '../apis/level'
import { languageAtom, useTranslation } from '../i18n/i18n'
import { createCustomLevel, findLevelByStageName } from '../models/level'
import { getLocalizedOperatorName } from '../models/operator'
import { Paragraphs } from './Paragraphs'
import { ReLinkRenderer } from './ReLink'
import { UserName } from './UserName'
import { EDifficulty } from './entity/EDifficulty'
import { EDifficultyLevel, NeoELevel } from './entity/ELevel'

interface OperationCardProps {
  operation: Operation
  selectable?: boolean
  selected?: boolean
  onSelect?: (operation: Operation, selected: boolean) => void
}

export const NeoOperationCard = ({ operation, ...selection }: OperationCardProps) => {
  const t = useTranslation()
  const { data: levels } = useLevels()

  return (
    <li className={s.item}>
      <ReLinkRenderer
        search={{ op: operation.id }}
        render={({ onClick, onKeyDown }) => (
          <Card interactive className={s.card} elevation={2} tabIndex={0} onClick={onClick} onKeyDown={onKeyDown}>
            <Tooltip content={operation.parsedContent.doc.title} className={s.ellipsis}>
              <H4 className={s.title}>
                <span className={s.ellipsis}>{operation.parsedContent.doc.title}</span>
                {operation.type === CopilotType.VIDEO && (
                  <Tag minimal intent="success" className={s.badge}>
                    {t.components.OperationCard.type_video}
                  </Tag>
                )}
                {operation.type === CopilotType.PRTS && (
                  <Tag minimal className={s.status}>
                    {t.components.OperationCard.type_prts}
                  </Tag>
                )}
                {operation.status === CopilotSetStatus.Private && (
                  <Tag minimal className={s.status}>
                    {t.components.OperationCard.private}
                  </Tag>
                )}
              </H4>
            </Tooltip>

            <div className={s.level}>
              <NeoELevel
                level={
                  findLevelByStageName(levels, operation.parsedContent.stageName) ||
                  createCustomLevel(operation.parsedContent.stageName)
                }
              />
              <EDifficulty difficulty={operation.parsedContent.difficulty ?? OpDifficulty.UNKNOWN} />
            </div>

            <div className={s.description}>
              <Paragraphs
                content={operation.parsedContent.doc.details}
                limitHeight={21 * 13.5} // 13 lines, 21px per line; the extra 0.5 line is intentional so the `mask` effect is obvious
              />
            </div>

            <div className={s.operators}>{t.components.OperationCard.operators_and_groups}</div>
            <OperatorTags operation={operation} />

            <div className={s.footer}>
              <div className={s.rating}>
                <Icon icon={Star} filled />
                <OperationRating className={s.score} operation={operation} layout="horizontal" />
              </div>
              <div className={s.spacer} />

              <Tooltip
                placement="top"
                content={t.components.OperationCard.views_count({
                  count: operation.views,
                })}
              >
                <div className={s.views}>
                  <Icon icon={Eye} className={s.metaIcon} />
                  <span>{operation.views}</span>
                </div>
              </Tooltip>
            </div>

            <div className={s.footer}>
              <div>
                <Icon icon={Clock} className={s.metaIcon} />
                <RelativeTime TooltipProps={{ placement: 'top' }} moment={operation.uploadTime} />
              </div>
              <div className={s.spacer} />
              <div className={s.author}>
                <Icon icon={UserRound} className={s.metaIcon} />
                <UserName userId={operation.uploaderId}>{operation.uploader}</UserName>
              </div>
            </div>
          </Card>
        )}
      />

      <CardActions className={s.actions} operation={operation} {...selection} />
    </li>
  )
}

export const OperationCard = ({ operation, ...selection }: OperationCardProps) => {
  const t = useTranslation()
  const { data: levels } = useLevels()

  return (
    <li className={s.row}>
      <ReLinkRenderer
        search={{ op: operation.id }}
        render={({ onClick, onKeyDown }) => (
          <Card interactive elevation={2} tabIndex={0} onClick={onClick} onKeyDown={onKeyDown}>
            <div className={s.header}>
              {/* title */}
              <div className={s.identity}>
                <div className={s.titleRow}>
                  <H4 className={s.rowTitle}>
                    {operation.parsedContent.doc.title}
                    {operation.type === CopilotType.VIDEO && (
                      <Tag minimal intent="success" className={s.badge}>
                        {t.components.OperationCard.type_video}
                      </Tag>
                    )}
                    {operation.type === CopilotType.PRTS && (
                      <Tag minimal className={s.status}>
                        {t.components.OperationCard.type_prts}
                      </Tag>
                    )}
                    {operation.status === CopilotSetStatus.Private && (
                      <Tag minimal className={s.status}>
                        {t.components.OperationCard.private}
                      </Tag>
                    )}
                  </H4>
                </div>
                <H5 className={s.rowLevel}>
                  <EDifficultyLevel
                    level={
                      findLevelByStageName(levels, operation.parsedContent.stageName) ||
                      createCustomLevel(operation.parsedContent.stageName)
                    }
                    difficulty={operation.parsedContent.difficulty}
                  />
                </H5>
              </div>

              <div className={s.break} />

              {/* meta */}
              <div className={s.metadata}>
                <div className={s.rating}>
                  <Icon icon={Star} filled />
                  <OperationRating className={s.score} operation={operation} layout="horizontal" />
                </div>

                <Tooltip
                  placement="top"
                  content={t.components.OperationCard.views_count({
                    count: operation.views,
                  })}
                >
                  <div>
                    <Icon icon={Eye} className={s.metaIcon} />
                    <span>{operation.views}</span>
                  </div>
                </Tooltip>

                <div>
                  <Icon icon={Clock} className={s.metaIcon} />
                  <RelativeTime TooltipProps={{ placement: 'top' }} moment={operation.uploadTime} />
                </div>

                <div>
                  <Icon icon={UserRound} className={s.metaIcon} />
                  <UserName userId={operation.uploaderId}>{operation.uploader}</UserName>
                </div>
              </div>
            </div>
            <div className={s.columns}>
              <div className={s.column}>
                <Paragraphs
                  content={operation.parsedContent.doc.details}
                  limitHeight={21 * 13.5} // 13 lines, 21px per line; the extra 0.5 line is intentional so the `mask` effect is obvious
                />
              </div>
              <div className={s.column}>
                <div className={s.rowOperators}>{t.components.OperationCard.operators_and_groups}</div>
                <OperatorTags operation={operation} />
              </div>
            </div>
          </Card>
        )}
      />
      <CardActions className={s.rowActions} operation={operation} {...selection} />
    </li>
  )
}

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

const CardActions = ({
  className,
  operation,
  selected,
  selectable,
  onSelect,
}: OperationCardProps & { className: string }) => {
  const t = useTranslation()
  return selectable ? (
    <Button
      small
      minimal={!selected}
      outlined={!selected}
      intent="primary"
      className={className}
      aria-label={t.components.OperationCard.select_job({ title: operation.parsedContent.doc.title })}
      aria-pressed={!!selected}
      icon={selected ? Check : <span data-icon="" className={s.emptyCheck} />}
      onClick={() => onSelect?.(operation, !selected)}
    />
  ) : (
    <div className={clsx(s.buttons, className)}>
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
        <AddToOperationSetButton
          small
          icon={Plus}
          aria-label={t.components.OperationCard.add_to_job_set}
          operationIds={[operation.id]}
        />
      </Tooltip>
    </div>
  )
}
