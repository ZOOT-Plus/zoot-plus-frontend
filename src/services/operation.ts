import { showManualCopy } from 'components/ManualCopyDialog'
import { AppToaster } from 'components/Toaster'

import { i18n } from '../i18n/i18n'
import { CopilotDocV1 } from '../models/copilot.schema'
import { ShortCodeContent, toShortCode } from '../models/shortCode'
import { formatError } from '../utils/error'
import { OperationApi } from '../utils/zoot-plus-client'
import { snakeCaseKeysUnicode } from '../utils/object'
import { wrapErrorMessage } from '../utils/wrapErrorMessage'
import { writeTextToClipboard } from 'utils/clipboard'

const doTriggerDownloadJSON = (content: string, filename: string) => {
  const blob = new Blob([content], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export const handleDownloadJSON = (operationDoc: CopilotDocV1.Operation) => {
  // pretty print the JSON
  const json = JSON.stringify(snakeCaseKeysUnicode(operationDoc), null, 2)

  doTriggerDownloadJSON(json, `PRTSPlus_${operationDoc.doc.title}.json`)

  AppToaster.show({
    message: i18n.services.operation.json_downloaded,
    intent: 'success',
  })
}

export const handleLazyDownloadJSON = async (id: number, title: string) => {
  const resp = await wrapErrorMessage(
    (e) =>
      i18n.services.operation.json_download_failed({
        error: formatError(e),
      }),
    new OperationApi().getCopilotById({
      id: id,
    }),
  )

  try {
    const json = JSON.stringify(snakeCaseKeysUnicode(JSON.parse(resp.data!.content)), null, 2)
    doTriggerDownloadJSON(json, `PRTSPlus_${title}.json`)
    AppToaster.show({
      message: i18n.services.operation.json_downloaded,
      intent: 'success',
    })
  } catch (e) {
    console.error(e)
    AppToaster.show({
      message: i18n.services.operation.json_data_error,
      intent: 'danger',
    })
  }
}

export const copyShortCode = async (target: ShortCodeContent, { successToast = true } = {}) => {
  const code = toShortCode(target)
  try {
    if ((await writeTextToClipboard(code)) === 'legacy') {
      showManualCopy(code)
      return false
    }
  } catch (e) {
    AppToaster.show({
      message: i18n.services.operation.shortcode_copy_failed({
        error: formatError(e),
      }),
      intent: 'danger',
    })
    showManualCopy(code)
    return false
  }

  if (successToast) {
    AppToaster.show({
      message: i18n.services.operation.shortcode_copied,
      intent: 'success',
    })
  }
  return true
}
