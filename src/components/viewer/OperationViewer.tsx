import { AnchorButton, Button, ButtonGroup } from 'components/ui/Button'
import { Card, H3, H4, H6, NonIdealState, Tag } from 'components/ui/Display'
import { Collapse } from 'components/ui/Dialog'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuDivider, MenuItem } from 'components/ui/Menu'
import { Popover, Tooltip } from 'components/ui/Popover'
import { Switch } from 'components/ui/Forms'
import {
  ChevronDown,
  CircleAlert,
  Clipboard,
  Clock,
  Download,
  Eye,
  FileText,
  MessageSquare,
  Network,
  Pencil,
  Slash,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserRound,
  Video,
  Wrench,
} from 'lucide-react'
import { ErrorBoundary } from '@sentry/react'

import { banComments, deleteOperation, rateOperation, useOperation, useRefreshOperations } from 'apis/operation'
import clsx from 'clsx'
import { useAtom } from 'jotai'
import { ComponentType, FC, useEffect, useId, useState } from 'react'
import { copyShortCode, handleDownloadJSON } from 'services/operation'
import { BanCommentsStatusEnum, CopilotSetStatus } from 'zoot-plus-client'

import { FactItem } from 'components/FactItem'
import { HelperText } from 'components/HelperText'
import { OperatorCard } from 'components/OperatorCard'
import { Paragraphs } from 'components/Paragraphs'
import { RelativeTime } from 'components/RelativeTime'
import { withSuspensable } from 'components/Suspensable'
import { AppToaster } from 'components/Toaster'
import { DrawerLayout } from 'components/drawer/DrawerLayout'
import { EDifficultyLevel } from 'components/entity/ELevel'
import { OperationRating } from 'components/viewer/OperationRating'
import { OperatorsAndGroupsHelpNote } from 'components/viewer/OperatorsAndGroupsHelpNote'
import { CopilotType, OpRatingType, Operation } from 'models/operation'
import { authAtom } from 'store/auth'
import { wrapErrorMessage } from 'utils/wrapErrorMessage'

import { useLevels } from '../../apis/level'
import { i18nDefer, useTranslation } from '../../i18n/i18n'
import { CopilotDocV1 } from '../../models/copilot.schema'
import { createCustomLevel, findLevelByStageName } from '../../models/level'
import { Level } from '../../models/operation'
import { gridModeAtom } from '../../store/pref'
import { formatError } from '../../utils/error'
import { ActionCard } from '../ActionCard'
import { ActionTimelineItem } from '../ActionTimelineItem'
import timeline from '../ActionTimelineItem.module.css'
import { Confirm } from '../Confirm'
import { ReLinkRenderer } from '../ReLink'
import { UserName } from '../UserName'
import { CommentArea } from './comment/CommentArea'
import s from './Viewer.module.css'

const ManageMenu: FC<{
  operation: Operation
  onRevalidateOperation: () => void
  onDelete: () => void
}> = ({ operation, onRevalidateOperation, onDelete }) => {
  const t = useTranslation()
  const refreshOperations = useRefreshOperations()

  const handleBanComments = async (status: BanCommentsStatusEnum) => {
    await wrapErrorMessage(
      (e) =>
        t.components.viewer.OperationViewer.operation_failed({
          error: formatError(e),
        }),
      banComments({ operationId: operation.id, status }),
    ).catch(console.warn)

    onRevalidateOperation()
  }

  const handleDelete = async () => {
    try {
      await wrapErrorMessage(
        (e) =>
          t.components.viewer.OperationViewer.delete_failed({
            error: formatError(e),
          }),
        deleteOperation({ id: operation.id }),
      )

      refreshOperations()

      AppToaster.show({
        intent: 'success',
        message: t.components.viewer.OperationViewer.delete_success,
      })
      onDelete()
    } catch (e) {
      console.warn(e)
    }
  }

  return (
    <>
      <Menu>
        <ReLinkRenderer
          to={`/create/${operation.id}`}
          target="_blank"
          render={(props) => (
            <MenuItem icon={Pencil} text={t.components.viewer.OperationViewer.modify_task} {...props} />
          )}
        />
        <ReLinkRenderer
          to={`/editor/${operation.id}`}
          target="_blank"
          render={(props) => (
            <MenuItem icon={Pencil} text={t.components.viewer.OperationViewer.modify_task_v2} {...props} />
          )}
        />
        {operation.commentStatus === BanCommentsStatusEnum.Enabled && (
          <Confirm
            intent="danger"
            trigger={({ handleClick }) => (
              <MenuItem
                icon={MessageSquare}
                text={t.components.viewer.OperationViewer.close_comments}
                shouldDismissPopover={false}
                onClick={handleClick}
              />
            )}
            onConfirm={() => handleBanComments(BanCommentsStatusEnum.Disabled)}
          >
            <H6>{t.components.viewer.OperationViewer.close_comments}</H6>
            <p>{t.components.viewer.OperationViewer.confirm_close_comments}</p>
            <p>{t.components.viewer.OperationViewer.existing_comments_preserved}</p>
          </Confirm>
        )}
        {operation.commentStatus === BanCommentsStatusEnum.Disabled && (
          <Confirm
            trigger={({ handleClick }) => (
              <MenuItem
                icon={MessageSquare}
                text={t.components.viewer.OperationViewer.open_comments}
                shouldDismissPopover={false}
                onClick={handleClick}
              />
            )}
            onConfirm={() => handleBanComments(BanCommentsStatusEnum.Enabled)}
          >
            <H6>{t.components.viewer.OperationViewer.open_comments}</H6>
            <p>{t.components.viewer.OperationViewer.confirm_open_comments}</p>
          </Confirm>
        )}
        <MenuDivider />
        <Confirm
          intent="danger"
          confirmButtonText={t.components.viewer.OperationViewer.delete}
          repeats={3}
          onConfirm={handleDelete}
          trigger={({ handleClick }) => (
            <MenuItem
              icon={Trash2}
              intent="danger"
              text={t.components.viewer.OperationViewer.delete_task}
              shouldDismissPopover={false}
              onClick={handleClick}
            />
          )}
        >
          <H4>{t.components.viewer.OperationViewer.delete_task}</H4>
          <p>{t.components.viewer.OperationViewer.confirm_delete_task}</p>
          <p>{t.components.viewer.OperationViewer.three_confirmations}</p>
        </Confirm>
      </Menu>
    </>
  )
}

const GridTimeline: FC<{
  actions: CopilotDocV1.Action[]
  groups?: CopilotDocV1.Group[]
}> = ({ actions, groups }) => {
  return (
    <div className={timeline.timeline}>
      <div className={timeline.grid}>
        {actions.map((action, idx) => (
          <div key={idx} className={timeline.cell}>
            <ActionTimelineItem
              index={idx}
              action={action}
              isLast={idx === actions.length - 1}
              groups={groups}
              grid={true} // use true just to activate card style
              showArrow={idx !== actions.length - 1}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export const OperationViewer: ComponentType<{
  operationId: Operation['id']
  onCloseDrawer: () => void
}> = withSuspensable(
  function OperationViewer({ operationId, onCloseDrawer }) {
    const t = useTranslation()
    const {
      data: operation,
      error,
      mutate,
    } = useOperation({
      id: operationId,
      suspense: true,
    })

    useEffect(() => {
      // on finished loading, scroll to #fragment if any
      if (operation) {
        const fragment = window.location.hash
        if (fragment) {
          const el = document.querySelector(fragment)
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' })
          }
        }
      }
    }, [operation])

    const { data: levels } = useLevels()

    const [auth] = useAtom(authAtom)

    // make eslint happy: we got Suspense out there
    if (!operation) throw new Error('unreachable')

    useEffect(() => {
      if (error) {
        AppToaster.show({
          intent: 'danger',
          message: t.components.viewer.OperationViewer.refresh_failed({
            error: formatError(error),
          }),
        })
      }
    }, [error, t])

    const handleRating = async (decision: OpRatingType) => {
      // cancel rating if already rated by the same type
      if (decision === operation.ratingType) {
        decision = OpRatingType.None
      }

      wrapErrorMessage(
        (e) =>
          t.components.viewer.OperationViewer.submit_rating_failed({
            error: formatError(e),
          }),
        mutate(async (val) => {
          await rateOperation({
            id: operationId,
            rating: decision,
          })
          return val
        }),
      ).catch(console.warn)
    }

    return (
      <DrawerLayout
        title={
          <>
            <Icon icon={FileText} />
            <span className={s.title}>{t.components.viewer.OperationViewer.task}</span>

            <div className={s.spacer} />

            <div className={s.toolbar}>
              {operation.uploaderId === auth.userId && (
                <Popover
                  content={
                    <ManageMenu
                      operation={operation}
                      onRevalidateOperation={() => mutate()}
                      onDelete={() => onCloseDrawer()}
                    />
                  }
                >
                  <Button icon={Wrench} text={t.components.viewer.OperationViewer.manage} rightIcon={ChevronDown} />
                </Popover>
              )}

              <Button
                icon={Download}
                text={t.components.viewer.OperationViewer.download_json}
                onClick={() => handleDownloadJSON(operation.parsedContent)}
              />

              <Button
                icon={Clipboard}
                text={t.components.viewer.OperationViewer.copy_secret_code}
                intent="primary"
                onClick={() => copyShortCode({ id: operation.id, type: 'operation' })}
              />
            </div>
          </>
        }
      >
        <ErrorBoundary
          fallback={
            <NonIdealState
              icon={CircleAlert}
              title={t.components.viewer.OperationViewer.render_error}
              description={t.components.viewer.OperationViewer.render_problem}
            />
          }
        >
          <OperationViewerInner levels={levels} operation={operation} handleRating={handleRating} />
        </ErrorBoundary>
      </DrawerLayout>
    )
  },
  {
    pendingTitle: i18nDefer.components.viewer.OperationViewer.loading_task,
  },
)

function OperationViewerInner({
  levels,
  operation,
  handleRating,
}: {
  levels: Level[]
  operation: Operation
  handleRating: (decision: OpRatingType) => Promise<void>
}) {
  const t = useTranslation()
  return (
    <div className={s.body}>
      <H3>
        {operation.parsedContent.doc.title}
        {operation.type === CopilotType.VIDEO && (
          <Tag minimal intent="success" className={s.videoTag}>
            {t.components.viewer.OperationViewer.type_video}
          </Tag>
        )}
        {operation.type === CopilotType.PRTS && (
          <Tag minimal className={s.statusTag}>
            {t.components.viewer.OperationViewer.type_prts}
          </Tag>
        )}
        {operation.status === CopilotSetStatus.Private && (
          <Tag minimal className={s.statusTag}>
            {t.components.viewer.OperationViewer.private}
          </Tag>
        )}
      </H3>

      <div className={s.summary}>
        <div className={s.column}>
          <Paragraphs content={operation.parsedContent.doc.details} linkify />
        </div>

        <div className={s.column}>
          <FactItem title={t.components.viewer.OperationViewer.stage}>
            <EDifficultyLevel
              level={
                findLevelByStageName(levels, operation.parsedContent.stageName) ||
                createCustomLevel(operation.parsedContent.stageName)
              }
              difficulty={operation.parsedContent.difficulty}
            />
          </FactItem>

          <FactItem relaxed className={s.ratingFact} title={t.components.viewer.OperationViewer.task_rating}>
            <OperationRating operation={operation} className={s.rating} />

            <ButtonGroup className={s.voting}>
              <Tooltip content="o(*≧▽≦)ツ" placement="bottom">
                <Button
                  icon={ThumbsUp}
                  aria-label={t.components.viewer.OperationViewer.like}
                  aria-pressed={operation.ratingType === OpRatingType.Like}
                  className={s.like}
                  intent={operation.ratingType === OpRatingType.Like ? 'success' : 'none'}
                  active={operation.ratingType === OpRatingType.Like}
                  onClick={() => handleRating(OpRatingType.Like)}
                />
              </Tooltip>
              <Tooltip content=" ヽ(。>д<)ｐ" placement="bottom">
                <Button
                  icon={ThumbsDown}
                  aria-label={t.components.viewer.OperationViewer.dislike}
                  aria-pressed={operation.ratingType === OpRatingType.Dislike}
                  className={s.dislike}
                  intent={operation.ratingType === OpRatingType.Dislike ? 'danger' : 'none'}
                  active={operation.ratingType === OpRatingType.Dislike}
                  onClick={() => handleRating(OpRatingType.Dislike)}
                />
              </Tooltip>
            </ButtonGroup>
          </FactItem>
        </div>

        <div className={s.metadata}>
          <FactItem dense title={t.components.viewer.OperationViewer.views} icon={Eye}>
            <span className={s.factValue}>{operation.views}</span>
          </FactItem>

          <FactItem dense title={t.components.viewer.OperationViewer.published_at} icon={Clock}>
            <span className={s.factValue}>
              <RelativeTime moment={operation.uploadTime} />
            </span>
          </FactItem>

          <FactItem dense title={t.components.viewer.OperationViewer.author} icon={UserRound}>
            <UserName className={s.factValue} userId={operation.uploaderId}>
              {operation.uploader}
            </UserName>
          </FactItem>
        </div>
      </div>

      <div className={s.divider} />

      <ErrorBoundary
        fallback={
          <NonIdealState
            icon={CircleAlert}
            title={t.components.viewer.OperationViewer.render_error}
            description={t.components.viewer.OperationViewer.render_preview_problem}
            className={s.previewError}
          />
        }
      >
        <OperationViewerInnerDetails operation={operation} />
      </ErrorBoundary>

      <div className={s.divider} />

      <div className={s.section}>
        {operation.commentStatus === BanCommentsStatusEnum.Disabled ? (
          <>
            <H4 className={s.commentsHeading} id="comment">
              {t.components.viewer.OperationViewer.comments}
            </H4>
            <NonIdealState
              icon={Network}
              title={t.components.viewer.OperationViewer.comments_closed}
              description={t.components.viewer.OperationViewer.comments_closed_note}
            />
          </>
        ) : (
          <CommentArea operationId={operation.id} />
        )}
      </div>
    </div>
  )
}
function OperationViewerInnerDetails({ operation }: { operation: Operation }) {
  const t = useTranslation()
  const [showOperators, setShowOperators] = useState(true)
  const [showActions, setShowActions] = useState(false)
  const [gridMode, setGridMode] = useAtom(gridModeAtom)
  const operatorsContentId = useId()

  const isVideo = operation.type === CopilotType.VIDEO

  return (
    <div>
      <H4 className={s.operatorsTitle}>
        <button
          type="button"
          className={s.operatorsToggle}
          aria-expanded={showOperators}
          aria-controls={operatorsContentId}
          onClick={() => setShowOperators((v) => !v)}
        >
          {t.components.viewer.OperationViewer.operators_and_groups}
          <Icon icon={ChevronDown} className={clsx(s.chevron, showOperators && s.expanded)} />
        </button>
      </H4>
      <OperatorsAndGroupsHelpNote />
      <div id={operatorsContentId}>
        <Collapse isOpen={showOperators}>
          <div className={clsx(s.operators, s.operatorList)}>
            {!operation.parsedContent.opers?.length && !operation.parsedContent.groups?.length && (
              <NonIdealState
                className={s.empty}
                title={t.components.viewer.OperationViewer.no_operators}
                description={t.components.viewer.OperationViewer.no_operators_added}
                icon={Slash}
                layout="horizontal"
              />
            )}
            {operation.parsedContent.opers?.map((operator) => (
              <OperatorCard key={operator.name} operator={operator} />
            ))}
          </div>
          <div className={s.groups}>
            {operation.parsedContent.groups?.map((group) => (
              <Card elevation={1} className={s.group} key={group.name}>
                <H6 className={s.groupTitle}>{group.name}</H6>
                <div className={s.groupMembers}>
                  {group.opers?.filter(Boolean).map((operator) => (
                    <OperatorCard key={operator.name} operator={operator} />
                  ))}

                  {group.opers?.filter(Boolean).length === 0 && (
                    <span className={s.emptyGroup}>{t.components.viewer.OperationViewer.no_operator}</span>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </Collapse>
      </div>

      <div className={s.actionsHeader}>
        {isVideo ? (
          <H4 className={s.videoTitle}>{t.components.viewer.OperationViewer.video_guide}</H4>
        ) : (
          <>
            <H4 className={s.actionsToggle} onClick={() => setShowActions((v) => !v)}>
              {t.components.viewer.OperationViewer.action_sequence}
              <Icon icon={ChevronDown} className={clsx(s.chevron, showActions && s.expanded)} />
            </H4>
            {showActions && (
              <Switch
                checked={gridMode}
                onChange={(e) => setGridMode(e.currentTarget.checked)}
                label={t.components.viewer.OperationViewer.grid_mode}
                className={s.gridMode}
                innerLabel={t.components.viewer.OperationViewer.grid_off}
                innerLabelChecked={t.components.viewer.OperationViewer.grid_on}
              />
            )}
          </>
        )}
      </div>
      {isVideo ? (
        <div className={s.video}>
          {operation.videoUrl ? (
            <AnchorButton
              large
              intent="primary"
              icon={Video}
              href={operation.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              text={t.components.viewer.OperationViewer.watch_video}
            />
          ) : (
            <NonIdealState
              className={s.empty}
              title={t.components.viewer.OperationViewer.no_video}
              icon={Slash}
              layout="horizontal"
            />
          )}
        </div>
      ) : (
        <Collapse isOpen={showActions}>
          {operation.parsedContent.actions?.length ? (
            <>
              <HelperText className={s.hint}>
                <span>
                  {t.components.viewer.OperationViewer.coordinate_hint.jsx({
                    map: (name) => (
                      <a href="https://map.ark-nights.com/" target="_blank" rel="noopener noreferrer">
                        {name}
                      </a>
                    ),
                  })}
                </span>
              </HelperText>
              {gridMode ? (
                <GridTimeline actions={operation.parsedContent.actions} groups={operation.parsedContent.groups} />
              ) : (
                <div className={s.actionList}>
                  {operation.parsedContent.actions.map((action, i) => (
                    <ActionCard action={action} key={i} />
                  ))}
                </div>
              )}
            </>
          ) : (
            <NonIdealState
              className={s.empty}
              title={t.components.viewer.OperationViewer.no_actions}
              description={t.components.viewer.OperationViewer.no_actions_defined}
              icon={Slash}
              layout="horizontal"
            />
          )}
        </Collapse>
      )}
    </div>
  )
}
