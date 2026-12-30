import s from './OperationCard.module.css'
import { Button } from 'components/ui/Button'
import { Card, H4, Tag } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Tooltip } from 'components/ui/Popover'
import { Clipboard, Clock, FileText, UserRound } from 'lucide-react'
import { copyShortCode } from 'services/operation'

import { ReLinkRenderer } from 'components/ReLink'
import { RelativeTime } from 'components/RelativeTime'
import { OperationSetListItem } from 'models/operation-set'

import { useTranslation } from '../i18n/i18n'
import { Paragraphs } from './Paragraphs'
import { UserName } from './UserName'

export const NeoOperationSetCard = ({ operationSet }: { operationSet: OperationSetListItem }) => {
  const t = useTranslation()
  return (
    <ReLinkRenderer
      search={{ opset: operationSet.id }}
      render={({ onClick, onKeyDown }) => (
        <Card
          interactive={true}
          elevation={2}
          tabIndex={0}
          onClick={onClick}
          onKeyDown={onKeyDown}
          className={s.setCard}
        >
          {/* title */}
          <div className={s.setHeading}>
            <Tooltip content={operationSet.name} className={s.setName}>
              <H4 className={s.setTitle}>
                {operationSet.status === 'PRIVATE' && (
                  <Tag className={s.prefix}>{t.components.OperationSetCard.private}</Tag>
                )}
                {operationSet.name}
              </H4>
            </Tooltip>
          </div>
          <div className={s.setSummary}>
            <div>
              <Paragraphs
                content={operationSet.description}
                limitHeight={21 * 13.5} // 13 lines, 21px per line; the extra 0.5 line is intentional so the `mask` effect is obvious
              />
            </div>
          </div>

          <div className={s.footer}>
            <div className={s.setStats}>
              <Icon icon={FileText} className={s.prefix} />
              <span>
                {t.components.OperationSetCard.jobs_count({
                  count: operationSet.copilotIds.length,
                })}
              </span>

              <Icon icon={Clock} className={s.clock} />
              <RelativeTime TooltipProps={{ placement: 'top' }} moment={operationSet.createTime} />
            </div>
            <div className={s.spacer} />
            <div className={s.author}>
              <Icon icon={UserRound} className={s.metaIcon} />
              <UserName userId={operationSet.creatorId}>{operationSet.creator}</UserName>
            </div>
          </div>

          <CardActions className={s.actions} operationSet={operationSet} />
        </Card>
      )}
    />
  )
}

export const OperationSetCard = ({ operationSet }: { operationSet: OperationSetListItem }) => {
  const t = useTranslation()
  return (
    <ReLinkRenderer
      search={{ opset: operationSet.id }}
      render={({ onClick, onKeyDown }) => (
        <Card interactive={true} elevation={2} tabIndex={0} onClick={onClick} onKeyDown={onKeyDown} className={s.row}>
          <div className={s.header}>
            {/* title */}
            <div className={s.identity}>
              <div className={s.titleRow}>
                <H4 className={s.rowTitle}>{operationSet.name}</H4>
              </div>
            </div>

            <div className={s.break} />

            {/* meta */}
            <div className={s.metadata}>
              <div className={s.setStats}>
                <Icon icon={FileText} className={s.prefix} />
                <span>
                  {t.components.OperationSetCard.jobs_count({
                    count: operationSet.copilotIds.length,
                  })}
                </span>

                <Icon icon={Clock} className={s.clock} />
                <RelativeTime TooltipProps={{ placement: 'top' }} moment={operationSet.createTime} />
              </div>
              <div>
                <Icon icon={UserRound} className={s.metaIcon} />
                <UserName userId={operationSet.creatorId}>{operationSet.creator}</UserName>
              </div>
            </div>
          </div>
          <div className={s.columns}>
            <div className={s.column}>
              <Paragraphs
                content={operationSet.description}
                limitHeight={21 * 13.5} // 13 lines, 21px per line; the extra 0.5 line is intentional so the `mask` effect is obvious
              />
            </div>
          </div>

          <CardActions className={s.rowActions} operationSet={operationSet} />
        </Card>
      )}
    />
  )
}

const CardActions = ({ className, operationSet }: { className?: string; operationSet: OperationSetListItem }) => {
  const t = useTranslation()
  return (
    <div className={className}>
      <Tooltip
        placement="bottom"
        content={<div className={s.hint}>{t.components.OperationSetCard.copy_secret_code}</div>}
      >
        <Button
          small
          icon={Clipboard}
          aria-label={t.components.OperationSetCard.copy_secret_code}
          onClick={(e) => {
            e.stopPropagation()
            copyShortCode({ id: operationSet.id, type: 'operation-set' })
          }}
        />
      </Tooltip>
    </div>
  )
}
