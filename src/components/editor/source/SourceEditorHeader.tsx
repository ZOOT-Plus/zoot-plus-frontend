import { showManualCopy } from 'components/ManualCopyDialog'
import { Button } from 'components/ui/Button'
import { Icon } from 'components/ui/Icon'
import { Menu, MenuItem } from 'components/ui/Menu'
import { Popover } from 'components/ui/Popover'
import { ChevronDown, Clipboard, Download, FileInput as FileInputIcon, FileOutput, SquarePen } from 'lucide-react'
import { FC, useState } from 'react'

import { writeTextToClipboard } from 'utils/clipboard'
import { useTranslation } from '../../../i18n/i18n'
import { CopilotDocV1 } from '../../../models/copilot.schema'
import { formatError } from '../../../utils/error'
import { AppToaster } from '../../Toaster'
import { FileImporter } from './FileImporter'
import { ShortCodeImporter } from './ShortCodeImporter'
import s from './SourceEditor.module.css'

interface SourceEditorHeaderProps {
  text: string
  onChange: (text: string) => void
}

export const SourceEditorHeader: FC<SourceEditorHeaderProps> = ({ text, onChange }) => {
  const t = useTranslation()
  return (
    <>
      <Icon icon={SquarePen} />
      <span className={s.title}>{t.components.editor.source.SourceEditorHeader.edit_json}</span>
      <div className={s.spacer} />
      <SourceEditorToolbar text={text} onChange={onChange} />
    </>
  )
}

interface SourceEditorToolbarProps {
  text: string
  onChange: (text: string) => void
}

export const SourceEditorToolbar: FC<SourceEditorToolbarProps> = ({ text, onChange }) => {
  const t = useTranslation()
  const [importDropdownOpen, setImportDropdownOpen] = useState(false)

  const handleImport = (text: string) => {
    setImportDropdownOpen(false)
    onChange(text)
  }

  const handleCopy = async () => {
    try {
      if ((await writeTextToClipboard(text)) === 'legacy') {
        showManualCopy(text)
        return
      }
    } catch (e) {
      AppToaster.show({
        message: t.components.editor.source.SourceEditorHeader.json_copy_failed({ error: formatError(e) }),
        intent: 'danger',
      })
      showManualCopy(text)
      return
    }

    AppToaster.show({
      message: t.components.editor.source.SourceEditorHeader.json_copied,
      intent: 'success',
    })
  }

  const handleDownload = () => {
    let title: string | undefined
    try {
      title = (JSON.parse(text) as CopilotDocV1.Operation).doc.title
    } catch (e) {
      console.warn(e)
    }

    const blob = new Blob([text], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `PRTSPlus_${title || t.components.editor.source.SourceEditorHeader.untitled}.json`
    link.click()
    URL.revokeObjectURL(url)

    AppToaster.show({
      message: t.components.editor.source.SourceEditorHeader.job_json_downloaded,
      intent: 'success',
    })
  }

  return (
    <>
      <Popover
        placement="bottom-start"
        isOpen={importDropdownOpen}
        onClose={() => setImportDropdownOpen(false)}
        content={
          <Menu>
            <FileImporter onImport={handleImport} />
            <ShortCodeImporter onImport={handleImport} />
          </Menu>
        }
      >
        <Button
          className={s.importButton}
          icon={FileInputIcon}
          text={t.components.editor.source.SourceEditorHeader.import}
          rightIcon={ChevronDown}
          onClick={() => setImportDropdownOpen(!importDropdownOpen)}
        />
      </Popover>

      <Popover
        placement="bottom-start"
        content={
          <Menu>
            <MenuItem icon={Clipboard} text={t.components.editor.source.SourceEditorHeader.copy} onClick={handleCopy} />
            <MenuItem
              icon={Download}
              text={t.components.editor.source.SourceEditorHeader.download}
              onClick={handleDownload}
            />
          </Menu>
        }
      >
        <Button icon={FileOutput} text={t.components.editor.source.SourceEditorHeader.export} rightIcon={ChevronDown} />
      </Popover>
    </>
  )
}
