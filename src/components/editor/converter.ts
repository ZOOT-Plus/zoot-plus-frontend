import { compact, uniqueId } from 'lodash-es'
import { DeepPartial, FieldArrayWithId } from 'react-hook-form'

import { stripEmptyRole } from 'models/converter'
import { CopilotDocV1, minimumRequiredForActions } from 'models/copilot.schema'

import { findOperatorDirection } from '../../models/operator'
import { findActionType } from '../../models/types'
import { snakeCaseKeysUnicode } from '../../utils/object'

/**
 * JSON schema treats absent optional fields and `null` fields differently:
 * absent fields pass validation, while `null` fails type checks.
 * Remove all `null` object fields recursively before exporting.
 */
const removeNullFields = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(removeNullFields)
  }

  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, fieldValue]) => fieldValue !== null)
        .map(([key, fieldValue]) => [key, removeNullFields(fieldValue)]),
    )
  }

  return value
}

const editorRows = (operation: DeepPartial<CopilotDocV1.Operation>) =>
  compact(
    [operation.actions, operation.opers, operation.groups, operation.groups?.map((group) => group?.opers)].flat(2),
  )

// RHF field-array rows are copies. Assign IDs before initializing/resetting the
// form so the drag, edit and delete handlers can find the same IDs in getValues().
export function withEditorIds<T extends DeepPartial<CopilotDocV1.Operation>>(operation: T): T {
  operation = JSON.parse(JSON.stringify(operation))
  editorRows(operation).forEach((item) => {
    item._id = uniqueId()
  })
  return operation
}

// Keep incomplete draft fields intact; only remove form-specific row identity.
export function withoutEditorIds<T extends DeepPartial<CopilotDocV1.Operation>>(operation: T): T {
  operation = JSON.parse(JSON.stringify(operation))
  editorRows(operation).forEach((item) => {
    delete item._id
    delete (item as Partial<FieldArrayWithId>).id
  })
  return operation
}

export function toEditableOperation(
  operation: DeepPartial<CopilotDocV1.Operation>,
): DeepPartial<CopilotDocV1.Operation> {
  operation = withEditorIds(operation)

  operation.actions?.forEach((action) => {
    const type = findActionType(action?.type)

    // normalize action type, e.g. '部署' -> 'Deploy'
    if (type.value !== 'Unknown') {
      action!.type = type.value
    }

    // role 为空串视为未填写，导入即清掉，避免原样导出
    stripEmptyRole(action!)

    if (type.value === 'Deploy') {
      const deployAction = action as CopilotDocV1.ActionDeploy
      const direction = findOperatorDirection(deployAction.direction).value

      // normalize direction, e.g. '上' -> 'Up'
      if (direction !== null) {
        deployAction.direction = direction
      }
    }
  })

  return operation
}

/**
 * Creates an operation in MAA's standard format. Used for exporting.
 */
export function toMaaOperation(
  operation: DeepPartial<CopilotDocV1.Operation>,
): DeepPartial<CopilotDocV1.OperationSnakeCased> {
  operation = removeNullFields(withoutEditorIds(operation)) as DeepPartial<CopilotDocV1.Operation>

  operation.minimumRequired = minimumRequiredForActions(operation.actions ?? [], operation.minimumRequired)

  return snakeCaseKeysUnicode(operation)
}

/**
 * Attempts to patch the operation to satisfy the JSON schema.
 */
export function patchOperation(operation: DeepPartial<CopilotDocV1.OperationSnakeCased>) {
  if (operation.doc) {
    operation.doc.details ||= operation.doc.title
  }
}
