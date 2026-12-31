import { Alert } from 'components/ui/Dialog'
import { Button } from 'components/ui/Button'
import { Card, H4, NonIdealState, Tag } from 'components/ui/Display'
import { Ellipsis, MessageSquare, Pin, ThumbsDown, ThumbsUp, Trash2 } from 'lucide-react'
import { useOperation } from 'apis/operation'
import clsx from 'clsx'
import { useAtom, useAtomValue } from 'jotai'
import { find } from 'lodash-es'
import { ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react'

import { deleteComment, rateComment, topComment, useComments } from '../../../apis/comment'
import { useTranslation } from '../../../i18n/i18n'
import {
  AUTHOR_MAX_COMMENT_LENGTH,
  CommentInfo,
  CommentRating,
  MAX_COMMENT_LENGTH,
  MainCommentInfo,
  SubCommentInfo,
  isMainComment,
  traverseComments,
} from '../../../models/comment'
import { Operation, OpRatingType } from '../../../models/operation'
import { authAtom, useViewerId } from '../../../store/auth'
import { formatError } from '../../../utils/error'
import { formatDateTime, formatRelativeTime } from '../../../utils/times'
import { wrapErrorMessage } from '../../../utils/wrapErrorMessage'
import { Markdown } from '../../Markdown'
import { OutlinedIcon } from '../../OutlinedIcon'
import { withSuspensable } from '../../Suspensable'
import { UserName } from '../../UserName'
import { CommentForm } from './CommentForm'
import s from './Comments.module.css'

interface CommentAreaProps {
  operationId: Operation['id']
}

interface CommentAreaContext {
  operationId: Operation['id']
  operationOwned: boolean
  replyTo?: CommentInfo
  setReplyTo: (replyTo?: CommentInfo) => void
  reload: () => Promise<unknown>
}

export const CommentAreaContext = createContext<CommentAreaContext>({} as any)

export const CommentArea = withSuspensable(function ViewerComments({ operationId }: CommentAreaProps) {
  const t = useTranslation()
  const { comments, total, isValidating, isReachingEnd, setSize, mutate } = useComments({
    operationId,
    suspense: true,
  })

  const auth = useAtomValue(authAtom)
  const operation = useOperation({ id: operationId }).data

  const operationOwned = !!(operation && auth.userId && operation.uploaderId === auth.userId)

  const maxLength = operationOwned ? AUTHOR_MAX_COMMENT_LENGTH : MAX_COMMENT_LENGTH

  const [replyTo, setReplyTo] = useState<CommentInfo>()

  // clear replyTo if it's not in comments
  useEffect(() => {
    if (replyTo && (!comments || !traverseComments(comments, (c) => c === replyTo))) {
      setReplyTo(undefined)
    }
  }, [replyTo, comments])

  const contextValue = useMemo(
    () => ({
      operationId,
      operationOwned,
      replyTo,
      setReplyTo,
      reload: () => mutate(),
    }),
    [operationId, operationOwned, replyTo, setReplyTo, mutate],
  )

  return (
    <CommentAreaContext.Provider value={contextValue}>
      <div>
        <H4 className={s.heading}>{t.components.viewer.OperationViewer.comments_count({ count: total })}</H4>
        <CommentForm primary className={s.newComment} maxLength={maxLength} />
        {comments?.map((comment) => (
          <MainComment key={comment.commentId} className={s.thread} comment={comment}>
            {comment.subCommentsInfos.map((sub) => (
              <SubComment
                key={sub.commentId}
                comment={sub}
                fromComment={
                  sub.fromCommentId === comment.commentId
                    ? undefined
                    : find(comment.subCommentsInfos, {
                        commentId: sub.fromCommentId,
                      })
                }
              />
            ))}
          </MainComment>
        ))}
        {isReachingEnd && !comments?.length && (
          <NonIdealState
            icon={MessageSquare}
            title={t.components.viewer.comment.no_comments}
            description={t.components.viewer.comment.encourage_author}
          />
        )}

        {isReachingEnd && !!comments?.length && (
          <div className={s.end}>{t.components.viewer.comment.reached_bottom}</div>
        )}

        {!isReachingEnd && (
          <Button
            loading={isValidating}
            text={t.components.viewer.comment.load_more}
            icon={Ellipsis}
            className={s.loadMore}
            large
            fill
            onClick={() => setSize((size) => size + 1)}
          />
        )}
      </div>
    </CommentAreaContext.Provider>
  )
})

const MainComment = ({
  className,
  comment,
  children,
}: {
  className?: string
  comment: MainCommentInfo
  children?: ReactNode
}) => {
  return (
    <Card className={clsx(className, comment.topping && s.pinned)}>
      <div>
        <CommentHeader comment={comment} />
        <CommentContent comment={comment} />
        <CommentActions comment={comment} />
      </div>
      {children}
    </Card>
  )
}

const SubComment = ({ comment, fromComment }: { comment: SubCommentInfo; fromComment?: SubCommentInfo }) => {
  const t = useTranslation()

  return (
    <div className={s.reply}>
      <CommentHeader comment={comment} />
      {comment.deleted ? (
        <div className={s.deleted}>{t.components.viewer.comment.deleted}</div>
      ) : (
        <div>
          <div className={s.replyContent}>
            {fromComment && (
              <>
                <Tag minimal className={s.replyTarget}>
                  {t.components.viewer.comment.reply}
                  <UserName userId={fromComment.uploaderId}>@{fromComment.uploader}</UserName>
                </Tag>
                :&nbsp;
              </>
            )}
            <CommentContent comment={comment} />
          </div>
          <CommentActions comment={comment} />
        </div>
      )}
    </div>
  )
}

const CommentHeader = ({ className, comment }: { className?: string; comment: CommentInfo }) => {
  const t = useTranslation()
  const { uploader, uploaderId, uploadTime } = comment
  const topping = isMainComment(comment) ? comment.topping : false
  const [{ userId }] = useAtom(authAtom)

  return (
    <div className={clsx(className, s.header)}>
      <div className={clsx(s.author, userId === uploaderId && s.self)}>
        <UserName userId={uploaderId}>{uploader}</UserName>
      </div>
      <div className={s.timestamp} title={formatDateTime(uploadTime)}>
        {formatRelativeTime(uploadTime)}
      </div>
      {topping && (
        <Tag minimal className={s.pinnedTag} intent="primary" icon={Pin}>
          {t.components.viewer.comment.pinned}
        </Tag>
      )}
    </div>
  )
}

const CommentContent = ({ className, comment: { message } }: { className?: string; comment: CommentInfo }) => {
  return <Markdown className={className}>{message}</Markdown>
}

const CommentActions = ({ className, comment }: { className?: string; comment: CommentInfo }) => {
  const t = useTranslation()
  const [{ userId }] = useAtom(authAtom)
  const { operationOwned, replyTo, setReplyTo, reload } = useContext(CommentAreaContext)
  const maxLength = operationOwned ? AUTHOR_MAX_COMMENT_LENGTH : MAX_COMMENT_LENGTH

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const handleDelete = async () => {
    if (pending) {
      return
    }

    setPending(true)

    await wrapErrorMessage(
      (e) => t.components.viewer.comment.delete_failed({ error: formatError(e) }),
      deleteComment({ commentId: comment.commentId }),
    ).catch(console.warn)

    void reload()
    setPending(false)
  }

  return (
    <div>
      <div className={clsx(className, s.actions)}>
        <CommentRatingButtons comment={comment} />
        <Button
          minimal
          small
          className={s.actionText}
          active={replyTo === comment}
          onClick={() => setReplyTo(replyTo === comment ? undefined : comment)}
        >
          {t.components.viewer.comment.reply}
        </Button>
        {operationOwned && isMainComment(comment) && <CommentTopButton comment={comment} />}
        {(operationOwned || userId === comment.uploaderId) && (
          <Button minimal small className={s.actionText} onClick={() => setDeleteDialogOpen(true)}>
            {t.components.viewer.comment.delete}
          </Button>
        )}

        <Alert
          isOpen={deleteDialogOpen}
          cancelButtonText={t.components.viewer.comment.cancel}
          confirmButtonText={t.components.viewer.comment.delete}
          icon={Trash2}
          intent="danger"
          canOutsideClickCancel
          loading={pending}
          onCancel={() => setDeleteDialogOpen(false)}
          onConfirm={handleDelete}
        >
          <H4>{t.components.viewer.comment.delete_comment}</H4>
          <p>
            {t.components.viewer.comment.confirm_delete}
            {isMainComment(comment) && t.components.viewer.comment.all_subcomments_deleted}
          </p>
        </Alert>
      </div>
      {replyTo === comment && <CommentForm inputAutoFocus className={s.replyForm} maxLength={maxLength} />}
    </div>
  )
}

const CommentRatingButtons = ({ comment }: { comment: CommentInfo }) => {
  const t = useTranslation()
  const viewer = useViewerId()
  const { commentId, like, ratingType } = comment
  const { reload } = useContext(CommentAreaContext)
  const liked = ratingType === OpRatingType.Like
  const disliked = ratingType === OpRatingType.Dislike
  const [pending, setPending] = useState(false)

  const rate = async (rating: CommentRating) => {
    if (pending) return
    setPending(true)
    try {
      await wrapErrorMessage(
        (e) => t.components.viewer.comment.rating_failed({ error: formatError(e) }),
        rateComment({ commentId, rating }, viewer).then(reload),
      ).catch(console.warn)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Button
        minimal
        small
        className={s.like}
        aria-pressed={liked}
        aria-disabled={pending || undefined}
        active={liked}
        intent={liked ? 'success' : 'none'}
        aria-label={t.components.viewer.comment.like({ count: like || 0 })}
        icon={<OutlinedIcon icon={ThumbsUp} size={14} />}
        onClick={() => rate(liked ? CommentRating.None : CommentRating.Like)}
      >
        <span aria-hidden="true">{like || ''}</span>
      </Button>
      <Button
        minimal
        small
        aria-pressed={disliked}
        aria-disabled={pending || undefined}
        active={disliked}
        intent={disliked ? 'danger' : 'none'}
        aria-label={t.components.viewer.comment.dislike}
        icon={<OutlinedIcon icon={ThumbsDown} size={14} />}
        onClick={() => rate(disliked ? CommentRating.None : CommentRating.Dislike)}
      />
    </>
  )
}

const CommentTopButton = ({ comment }: { comment: MainCommentInfo }) => {
  const t = useTranslation()
  const { commentId, topping } = comment
  const { reload } = useContext(CommentAreaContext)

  const [pending, setPending] = useState(false)

  const top = async () => {
    if (pending) {
      return
    }

    setPending(true)

    await wrapErrorMessage(
      (e) => t.components.viewer.comment.pin_failed({ error: formatError(e) }),
      topComment({ commentId, topping: !topping }),
    ).catch(console.warn)

    void reload()
    setPending(false)
  }

  return (
    <Button minimal small className={s.actionText} onClick={top}>
      {topping ? t.components.viewer.comment.unpin : t.components.viewer.comment.pin}
    </Button>
  )
}
