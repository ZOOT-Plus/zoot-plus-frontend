import {
  CommentsAreaInfo,
  JSONApiResponse,
  MaaResultCommentsAreaInfoFromJSON,
  QueriesCommentsAreaRequest,
} from 'zoot-plus-client'
import useSWRInfinite from 'swr/infinite'

import { CommentApi } from 'utils/zoot-plus-client'

import { i18n } from '../i18n/i18n'
import { CommentRating, MainCommentInfo, SubCommentInfo } from '../models/comment'
import { Operation, OpRatingType } from '../models/operation'
import { useViewerId } from '../store/auth'

// 2.1.0 的客户端会丢弃 rating_type。升级到包含该字段的版本后可直接用 queriesCommentsArea。
type WireVote = { rating_type?: OpRatingType }
function parseComments(json: { data?: { data: (WireVote & { sub_comments_infos: WireVote[] })[] } }) {
  const result = MaaResultCommentsAreaInfoFromJSON(json)
  const rows = json.data?.data
  if (!rows) return result
  result.data?.data.forEach((comment: MainCommentInfo, index) => {
    const raw = rows[index]
    comment.ratingType = raw.rating_type
    comment.subCommentsInfos.forEach((reply: SubCommentInfo, i) => {
      reply.ratingType = raw.sub_comments_infos[i].rating_type
    })
  })
  return result
}

export interface UseCommentsParams {
  operationId: Operation['id']
  descending?: boolean
  orderBy?: 'likeCount' | 'uploadTime'

  suspense?: boolean
}

export function useComments({ operationId, descending = true, orderBy, suspense }: UseCommentsParams) {
  const viewer = useViewerId()
  const {
    data: pages,
    setSize,
    mutate,
    isValidating,
  } = useSWRInfinite(
    (pageIndex, previousPage: CommentsAreaInfo) => {
      if (previousPage && !previousPage?.hasNext) {
        return null // reached the end
      }

      if (!isFinite(+operationId)) {
        throw new Error(i18n.apis.comment.invalid_operation_id)
      }

      return [
        'comments',
        {
          copilotId: operationId,
          limit: 50,
          page: pageIndex + 1,
          desc: descending,
          orderBy,
        } satisfies QueriesCommentsAreaRequest,
        viewer,
      ]
    },
    async ([, req, viewer]) => {
      const { raw } = await new CommentApi({
        sendToken: viewer ? 'always' : 'never',
        requireData: true,
      }).queriesCommentsAreaRaw(req)
      const res = await new JSONApiResponse(raw, parseComments).value()
      return res.data!
    },
    {
      suspense,
      focusThrottleInterval: 1000 * 60 * 30,
    },
  )

  const isReachingEnd = pages?.some((page) => !page.hasNext)

  const comments = pages?.map((el) => el.data).flat()
  const total = pages?.[0]?.total ?? 0

  return {
    comments,
    total,
    setSize,
    mutate,
    isValidating,
    isReachingEnd,
  }
}

export async function sendComment(req: { message: string; operationId: number; fromCommentId?: number }) {
  await new CommentApi().sendComments({
    commentsAddDTO: {
      message: req.message,
      copilotId: req.operationId,
      fromCommentId: req.fromCommentId,
      notification: false,
      commentStatus: 'ENABLED',
    },
  })
}

export async function deleteComment(req: { commentId: number }) {
  await new CommentApi().deleteComments({ commentsDeleteDTO: req })
}

export async function rateComment(req: { commentId: number; rating: CommentRating }, viewer: string | undefined) {
  await new CommentApi({ sendToken: viewer ? 'always' : 'never' }).ratesComments({ commentsRatingDTO: req })
}

export async function topComment(req: { commentId: number; topping: boolean }) {
  await new CommentApi().toppingComments({ commentsToppingDTO: req })
}
