import { isFinite, isPlainObject, isString } from 'lodash-es'

import { i18n } from '../../i18n/i18n'
import { CopilotDocV1, minimumRequiredForActions } from '../../models/copilot.schema'
import { validateCopilotSchema } from '../../models/copilot.schema.validator'
import { isHardMode, matchLevelByStageName, toHardMode, toNormalMode } from '../../models/level'
import { Level, OpDifficulty } from '../../models/operation'
import { findActionType } from '../../models/types'
import { formatError } from '../../utils/error'
import { AppToaster } from '../Toaster'

export async function parseOperationFile(file: File): Promise<object> {
  if (file.type !== 'application/json' && !/\.json$/i.test(file.name)) {
    throw new Error(i18n.components.uploader.utils.select_json_file)
  }

  try {
    const fileText = await file.text()

    const json = JSON.parse(fileText)

    if (!isPlainObject(json)) {
      throw new Error(i18n.components.uploader.utils.invalid_object)
    }

    return json
  } catch (e) {
    throw new Error(i18n.components.uploader.utils.json_parse_failed + formatError(e))
  }
}

function patchOperation(operation: object, levels: Level[]) {
  // Legacy exports used a two-part version or an empty field. Reject other invalid values.
  const version = operation['minimum_required']
  if (version === 'v4.0') operation['minimum_required'] = 'v4.0.0'
  else if (version === '' || version === null) delete operation['minimum_required']

  try {
    if (!operation['doc']) {
      operation['doc'] = {}
    }

    const stage_name = operation['stage_name']

    if (stage_name && isString(stage_name)) {
      // title
      if (!isString(operation['doc']['title']) || operation['doc']['title'] === '') {
        operation['doc']['title'] = stage_name
      }

      // description
      if (!isString(operation['doc']['details']) || operation['doc']['details'] === '') {
        operation['doc']['details'] = i18n.components.uploader.utils.job_with_stage_name({
          stageName: stage_name,
        })
      }

      // i18n compatibility of level id

      const expectsHardMode =
        isHardMode(stage_name) || (isFinite(operation['difficulty']) && operation['difficulty'] & OpDifficulty.HARD)

      const matchedLevels = levels.filter((level) => matchLevelByStageName(level, stage_name))

      const uniqueStageIds = new Set(
        matchedLevels.map(({ stageId }) => (expectsHardMode ? toHardMode(stageId) : toNormalMode(stageId))),
      )

      if (uniqueStageIds.size === 1) {
        operation['stage_name'] = [...uniqueStageIds][0]
      } else {
        const reason =
          uniqueStageIds.size > 0
            ? i18n.components.uploader.utils.stage_not_unique
            : i18n.components.uploader.utils.stage_not_found
        const error = new Error(`${reason}(${stage_name})`)

        ;(error as any).matchedLevels = matchedLevels

        throw error
      }
    }
  } catch (e) {
    console.warn(e)
    AppToaster.show({
      message: i18n.components.uploader.utils.auto_fix_failed + formatError(e),
      intent: 'warning',
    })
  }
}

export function prepareOperationForUpload(operation: object, levels: Level[]): CopilotDocV1.OperationSnakeCased {
  patchOperation(operation, levels)
  const { data, errors } = validateCopilotSchema(operation, 'upload')
  if (errors) throw new Error(i18n.components.uploader.utils.validation_failed + errors.join('；'))

  // 只写回版本号，不把 Zod 补出的可选技能、延迟等默认值写入上传文件。
  const actions = (data.actions ?? []).map((action) => {
    const type = findActionType(action.type).value
    return {
      type: type === 'Unknown' ? undefined : type,
      keepKills: 'keep_kills' in action && action.keep_kills,
    }
  })
  operation['minimum_required'] = minimumRequiredForActions(actions, data.minimum_required)
  return operation as CopilotDocV1.OperationSnakeCased
}
