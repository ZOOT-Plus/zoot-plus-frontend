import { Button } from 'components/ui/Button'
import { Callout, Spinner, Tag } from 'components/ui/Display'
import { FileInput, FormGroup } from 'components/ui/Forms'
import { Tooltip } from 'components/ui/Popover'
import { CircleAlert, CloudUpload, FileText } from 'lucide-react'
import { useLevels } from 'apis/level'
import { createOperation, useRefreshOperations } from 'apis/operation'
import { CopilotSetStatus } from 'zoot-plus-client'
import { type ChangeEvent, useId, useState } from 'react'

import { AppToaster } from 'components/Toaster'

import { useTranslation } from '../../i18n/i18n'
import { CopilotDocV1 } from '../../models/copilot.schema'
import { CopilotType } from '../../models/operation'
import { formatError } from '../../utils/error'
import { parseOperationFile, prepareOperationForUpload } from './utils'
import s from './OperationUploader.module.css'

interface FileEntry {
  file: File
  error?: string
  operation?: CopilotDocV1.OperationSnakeCased
  uploaded?: boolean
}

export function OperationUploader() {
  const t = useTranslation().components.uploader.OperationUploader
  const [files, setFiles] = useState<FileEntry[]>([])
  const { data: levels, error: levelError } = useLevels({ suspense: true })
  const [busy, setBusy] = useState<'parsing' | 'uploading'>()
  const inputId = useId()
  const refresh: (scope: 'mine') => void = useRefreshOperations()
  const pending = files.filter((file) => !file.uploaded)
  const settled = files.filter((file) => file.uploaded || file.error).length
  const retry = pending.some((file) => file.error)
  function disabledReason() {
    if (busy === 'uploading') return t.wait_upload
    if (busy === 'parsing') return t.wait_parsing
    if (levelError) return t.errors_exist
    if (!files.length) return t.select_files
    if (!pending.length) return t.contains_uploaded
    if (pending.some((file) => !file.operation)) return t.file_errors
    return undefined
  }
  const reason = disabledReason()

  const selectFiles = async ({ currentTarget }: ChangeEvent<HTMLInputElement>) => {
    setBusy('parsing')
    const selected = Array.from(currentTarget.files ?? [])
    currentTarget.value = ''
    const entries = await Promise.all(
      selected.map(async (file): Promise<FileEntry> => {
        try {
          return { file, operation: prepareOperationForUpload(await parseOperationFile(file), levels) }
        } catch (error) {
          return { file, error: formatError(error) }
        }
      }),
    )
    setFiles(entries)
    setBusy(undefined)
  }

  const upload = async () => {
    if (reason) return
    setBusy('uploading')
    const batch = files.map((entry) => (entry.uploaded ? entry : { ...entry, error: undefined }))
    setFiles(batch)
    let successCount = 0
    await Promise.all(
      batch.map(async (entry) => {
        if (entry.uploaded) return
        let result: FileEntry
        try {
          await createOperation({
            content: JSON.stringify(entry.operation),
            status: CopilotSetStatus.Private,
            type: CopilotType.PRTS,
          })
          result = { ...entry, uploaded: true }
          successCount++
        } catch (error) {
          result = { ...entry, error: t.upload_failed({ error: formatError(error) }) }
        }
        setFiles((current) => current.map((file) => (file === entry ? result : file)))
      }),
    )
    setBusy(undefined)
    if (successCount) refresh('mine')
    const errorCount = pending.length - successCount
    AppToaster.show({
      intent: !errorCount ? 'success' : successCount ? 'warning' : 'danger',
      message: t.upload_complete({ successCount, errorCount }),
    })
  }

  return (
    <div className={s.content}>
      <p>
        {t.edit_before_upload_message}
        <Tag minimal className={s.editTag}>
          {t.edit_json}
        </Tag>
        {t.import_job}
      </p>

      <FormGroup
        className={s.section}
        label={<span className={s.fieldLabel}>{t.select_job_files}</span>}
        labelFor={inputId}
        labelInfo={t.json_files_only}
      >
        <FileInput
          large
          fill
          disabled={!!busy}
          buttonText={t.browse}
          text={files.length ? t.file_count({ count: files.length }) : t.choose_files}
          inputProps={{
            id: inputId,
            accept: '.json',
            multiple: true,
          }}
          onInputChange={selectFiles}
        />
      </FormGroup>

      <Tooltip fill className={s.section} placement="top" content={reason}>
        <Button
          large
          fill
          aria-disabled={!!reason || undefined}
          aria-live="polite"
          icon={busy === 'uploading' ? <Spinner size={20} value={settled / files.length} /> : CloudUpload}
          onClick={upload}
        >
          {busy === 'uploading' ? `${settled}/${files.length}` : retry && !reason ? t.retry_failed : t.upload}
        </Button>
      </Tooltip>

      {levelError && (
        <Callout className={s.levelError} intent="danger" icon={CircleAlert} title={t.error}>
          {formatError(levelError)}
        </Callout>
      )}

      {!!files.length && <div className={s.detailsHeading}>{t.file_details}</div>}
      {files.map(({ file, uploaded, error, operation }, index) => (
        <Callout
          className={s.fileStatus}
          title={file.name}
          key={index}
          intent={uploaded ? 'success' : error ? 'danger' : 'none'}
          icon={!uploaded && !error ? FileText : undefined}
        >
          <p className={s.operationTitle}>{operation ? operation.doc.title || t.untitled : null}</p>
          {error && <p className={s.fileError}>{error}</p>}
        </Callout>
      ))}
    </div>
  )
}
