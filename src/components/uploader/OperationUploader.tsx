import { AnchorButton } from 'components/ui/Button'
import { Callout, H4, Spinner, Tag } from 'components/ui/Display'
import { FileInput, FormGroup } from 'components/ui/Forms'
import { Icon } from 'components/ui/Icon'
import { Tooltip } from 'components/ui/Popover'
import { CircleAlert, CloudUpload, FileText } from 'lucide-react'
import { useLevels } from 'apis/level'
import { createOperation } from 'apis/operation'
import { CopilotSetStatus } from 'zoot-plus-client'
import { ComponentType, useState } from 'react'

import { withSuspensable } from 'components/Suspensable'
import { AppToaster } from 'components/Toaster'
import { DrawerLayout } from 'components/drawer/DrawerLayout'

import { useTranslation } from '../../i18n/i18n'
import { CopilotDocV1 } from '../../models/copilot.schema'
import { CopilotType } from '../../models/operation'
import { formatError } from '../../utils/error'
import { parseOperationFile, patchOperation, validateOperation } from './utils'
import s from './OperationUploader.module.css'

interface FileEntry {
  file: File
  error?: string
  operation?: CopilotDocV1.OperationSnakeCased
  uploaded?: boolean
}

export const OperationUploader: ComponentType = withSuspensable(() => {
  const t = useTranslation()
  const [files, setFiles] = useState<FileEntry[]>([])
  const { data: levels, error: levelError } = useLevels({ suspense: true })
  const [isProcessing, setIsProcessing] = useState(false)
  const [isUploading, setIsUploading] = useState(false)

  // reasons are in the order of keys
  const nonUploadableReason = Object.entries({
    [t.components.uploader.OperationUploader.wait_upload]: isUploading,
    [t.components.uploader.OperationUploader.wait_parsing]: isProcessing,
    [t.components.uploader.OperationUploader.select_files]: !files.length,
    [t.components.uploader.OperationUploader.contains_uploaded]: files.some((file) => file.uploaded),
    [t.components.uploader.OperationUploader.file_errors]: files.some((file) => file.error),
    [t.components.uploader.OperationUploader.errors_exist]: levelError,
  }).find(([, value]) => value)?.[0]

  const isUploadable = !nonUploadableReason

  const handleFileSelect = async (event: React.FormEvent<HTMLInputElement>) => {
    if (event.currentTarget.files?.length) {
      setIsProcessing(true)

      const toFileEntry = async (file: File): Promise<FileEntry> => {
        const entry: FileEntry = { file }

        try {
          let content = await parseOperationFile(file)
          content = patchOperation(content, levels)

          validateOperation(content)

          entry.operation = content
        } catch (e) {
          entry.error = formatError(e)
          console.warn(e)
        }

        return entry
      }

      setFiles(await Promise.all(Array.from(event.currentTarget.files, toFileEntry)))

      setIsProcessing(false)
    } else {
      setFiles([])
    }
  }

  const handleOperationSubmit = async () => {
    if (!isUploadable || !files.length) {
      return
    }

    function updateFile(file: FileEntry, patch: Partial<FileEntry>) {
      setFiles((current) => current.map((entry) => (entry === file ? { ...entry, ...patch } : entry)))
    }

    setIsUploading(true)
    try {
      let successCount = 0

      await Promise.allSettled(
        files.map((file) =>
          createOperation({
            content: JSON.stringify(file.operation),
            status: CopilotSetStatus.Private,
            type: CopilotType.PRTS,
          })
            .then(() => {
              successCount++
              updateFile(file, {
                uploaded: true,
              })
            })
            .catch((e) => {
              console.warn(e)
              updateFile(file, {
                error: t.components.uploader.OperationUploader.upload_failed({
                  error: formatError(e),
                }),
              })
            }),
        ),
      )

      const errorCount = files.length - successCount

      AppToaster.show({
        intent: 'success',
        message: t.components.uploader.OperationUploader.upload_complete({
          successCount,
          errorCount,
        }),
      })
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <DrawerLayout
      title={
        <>
          <Icon icon={CloudUpload} />
          <span className={s.drawerTitle}>{t.components.uploader.OperationUploader.upload_local_jobs}</span>
        </>
      }
    >
      <div className={s.content}>
        <H4>{t.components.uploader.OperationUploader.upload_local_jobs}</H4>

        <p>
          {t.components.uploader.OperationUploader.edit_before_upload_message}
          <Tag minimal className={s.editTag}>
            {t.components.uploader.OperationUploader.edit_json}
          </Tag>
          {t.components.uploader.OperationUploader.import_job}
        </p>

        <FormGroup
          className={s.section}
          label={<span className={s.fieldLabel}>{t.components.uploader.OperationUploader.select_job_files}</span>}
          labelFor="file-input"
          labelInfo={t.components.uploader.OperationUploader.json_files_only}
        >
          <FileInput
            large
            fill
            disabled={isUploading || isProcessing}
            buttonText={t.components.uploader.OperationUploader.browse}
            text={
              files.length
                ? t.components.uploader.OperationUploader.file_count({
                    count: files.length,
                  })
                : t.components.uploader.OperationUploader.choose_files
            }
            inputProps={{
              accept: '.json',
              multiple: true,
            }}
            onInputChange={handleFileSelect}
          />
        </FormGroup>

        <Tooltip
          fill
          className={s.section}
          placement="top"
          disabled={!nonUploadableReason}
          content={nonUploadableReason}
        >
          {(() => {
            const settledCount = files.filter((file) => file.uploaded || file.error).length

            return (
              // do not use <Button> because its disabled state does not work well with Tooltip
              <AnchorButton
                large
                fill
                disabled={!isUploadable}
                icon={isUploading ? <Spinner size={20} value={settledCount / files.length} /> : CloudUpload}
                onClick={handleOperationSubmit}
              >
                {isUploading ? `${settledCount}/${files.length}` : t.components.uploader.OperationUploader.upload}
              </AnchorButton>
            )
          })()}
        </Tooltip>

        {levelError && (
          <Callout
            className={s.levelError}
            intent="danger"
            icon={CircleAlert}
            title={t.components.uploader.OperationUploader.error}
          >
            {formatError(levelError)}
          </Callout>
        )}

        {!!files.length && (
          <div className={s.detailsHeading}>{t.components.uploader.OperationUploader.file_details}</div>
        )}
        {files.map(({ file, uploaded, error, operation }, index) => (
          <Callout
            className={s.fileStatus}
            title={file.name}
            key={index}
            intent={uploaded ? 'success' : error ? 'danger' : 'none'}
            icon={!uploaded && !error ? FileText : undefined}
          >
            <p className={s.operationTitle}>
              {operation ? operation.doc.title || t.components.uploader.OperationUploader.untitled : null}
            </p>
            {error && <p className={s.fileError}>{error}</p>}
          </Callout>
        ))}
      </div>
    </DrawerLayout>
  )
})
