import s from './OperationCard.module.css'
import { Button } from 'components/ui/Button'
import { Tag } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { Tooltip } from 'components/ui/Popover'
import { Clipboard, FileText } from 'lucide-react'
import { copyShortCode } from 'services/operation'

import { PreviewCard } from './PreviewCard'
import { OperationSetListItem } from 'models/operation-set'

import { useTranslation } from '../i18n/i18n'

export function OperationSetCard({ operationSet, grid }: { operationSet: OperationSetListItem; grid: boolean }) {
  const t = useTranslation().components.OperationSetCard
  const { id, name, description, status, creatorId, creator, copilotIds, createTime } = operationSet
  return (
    <li className={grid ? s.item : s.row}>
      <PreviewCard
        grid={grid}
        search={{ opset: id }}
        title={name}
        description={description}
        badges={
          status === 'PRIVATE' && (
            <Tag minimal className={s.status}>
              {t.private}
            </Tag>
          )
        }
        stats={
          <div className={s.setStats}>
            <Icon icon={FileText} className={s.metaIcon} />
            {t.jobs_count({ count: copilotIds.length })}
          </div>
        }
        time={createTime}
        author={{ userId: creatorId, children: creator }}
      />
      <div className={s.actions}>
        <Tooltip placement="bottom" content={t.copy_secret_code}>
          <Button
            small
            icon={Clipboard}
            aria-label={t.copy_secret_code}
            onClick={() => copyShortCode({ id, type: 'operation-set' })}
          />
        </Tooltip>
      </div>
    </li>
  )
}
