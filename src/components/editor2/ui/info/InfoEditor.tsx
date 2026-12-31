import { FormGroup, InputGroup, Radio, RadioGroup, TextArea } from 'components/ui/Forms'
import { H4 } from 'components/ui/Display'
import { StageField, DifficultyField } from 'components/editor/StageFields'
import classic from 'components/editor/OperationEditor.module.css'
import { useAtomValue } from 'jotai'
import { memo } from 'react'
import type { OmitIndexSignature, Paths } from 'type-fest'

import { i18n, useTranslation } from '../../../../i18n/i18n'
import { isCustomLevel } from '../../../../models/level'
import { CopilotType, type Level, type OpDifficulty } from '../../../../models/operation'
import {
  CopilotTypePicker,
  TypeSwitchConfirmAlert,
  VideoUrlField,
  useTypeSwitchConfirm,
} from '../../../editor/CopilotTypePicker'
import { editorAtoms, useEdit } from '../../core/editor-state'
import { ValidatedOperation, getLabeledPath } from '../../core/schema'
import { IssuesDisplay } from '../Validator'
import { DifficultyPicker } from './DifficultyPicker'
import s from './InfoEditor.module.css'

export const InfoEditor = memo(({ legacy = false }: { legacy?: boolean }) => {
  const info = useAtomValue(editorAtoms.operationBase)
  const metadata = useAtomValue(editorAtoms.metadata)
  const actions = useAtomValue(editorAtoms.actions)
  const edit = useEdit()
  const t = useTranslation().components
  const labels = t.editor2.InfoEditor
  const editor = t.editor.OperationEditor
  const typeSwitch = useTypeSwitchConfirm({
    currentType: metadata.type,
    hasActions: () => actions.length > 0,
    hasVideoUrl: () => !!metadata.videoUrl,
    apply: (type) =>
      edit((_, set) => {
        set(editorAtoms.metadata, (prev) => ({
          ...prev,
          type,
          videoUrl: type === CopilotType.PRTS ? '' : prev.videoUrl,
        }))
        if (type === CopilotType.VIDEO) set(editorAtoms.actions, [])
        return { action: 'update-type', desc: i18n.components.CopilotTypePicker.type_label }
      }),
  })

  const setLevel = (stageName: string, level?: Level) =>
    edit((_, set) => {
      set(editorAtoms.operationBase, (prev) => {
        if (!level || prev.doc.title) return { ...prev, stageName }
        const title = isCustomLevel(level)
          ? level.name
          : [level.catTwo, level.catThree, level.name].filter(Boolean).join(' - ')
        return { ...prev, stageName, doc: { ...prev.doc, title } }
      })
      return { action: 'update-level', desc: i18n.actions.editor2.set_level }
    })

  const setDifficulty = (difficulty: OpDifficulty, programmatically = false) =>
    edit((_, set, skip) => {
      set(editorAtoms.operationBase, (prev) => ({ ...prev, difficulty }))
      return programmatically ? skip : { action: 'update-difficulty', desc: i18n.actions.editor2.set_difficulty }
    })

  const setText = (field: 'title' | 'details', text: string) =>
    edit((_, set) => {
      set(editorAtoms.operationBase, (prev) => ({ ...prev, doc: { ...prev.doc, [field]: text } }))
      return {
        action: 'update-' + field,
        desc: field === 'title' ? i18n.actions.editor2.set_title : i18n.actions.editor2.set_description,
        squashBy: '',
      }
    })

  const title = (
    <FormGroup
      contentClassName={s.field}
      label={legacy ? editor.job_title : labels.title}
      labelInfo="*"
      labelFor="doc.title"
    >
      <InputGroup
        id="doc.title"
        large
        fill={!legacy}
        placeholder={legacy ? editor.title_placeholder : labels.title_placeholder}
        value={info.doc.title || ''}
        onChange={(e) => setText('title', e.currentTarget.value)}
        onBlur={() => edit()}
      />
      <FieldError path="doc.title" />
    </FormGroup>
  )
  const details = (
    <FormGroup
      contentClassName={s.field}
      label={legacy ? editor.job_description : labels.description}
      labelFor="doc.details"
    >
      <TextArea
        id="doc.details"
        fill
        rows={4}
        autoResize={legacy}
        large
        placeholder={legacy ? editor.description_placeholder : labels.description_placeholder}
        value={info.doc.details || ''}
        onChange={(e) => setText('details', e.currentTarget.value)}
        onBlur={() => edit()}
      />
      <FieldError path="doc.details" />
    </FormGroup>
  )
  const stage = { value: info.stageName ?? '', difficulty: info.difficulty, onChange: setLevel }
  const difficulty = { stageName: stage.value, value: info.difficulty, onChange: setDifficulty }
  return (
    <div className={legacy ? s.classic : s.info}>
      {legacy ? <H4>{editor.job_metadata}</H4> : <h3 className={s.heading}>{labels.job_info}</h3>}
      <CopilotTypePicker type={metadata.type} locked={metadata.typeLocked} onChange={typeSwitch.requestChange} />
      {metadata.type === CopilotType.VIDEO && (
        <div className={legacy ? classic.video : s.video}>
          <VideoUrlField
            value={metadata.videoUrl}
            onChange={(videoUrl) =>
              edit((_, set) => {
                set(editorAtoms.metadata, (prev) => ({ ...prev, videoUrl }))
                return { action: 'update-video-url', desc: i18n.components.CopilotTypePicker.video_url, squashBy: '' }
              })
            }
          />
        </div>
      )}
      {legacy ? (
        <>
          <div className={classic.metadata}>
            <div className={classic.stage}>
              <StageField {...stage} />
              <FieldError path="stage_name" />
            </div>
            <div className={classic.description}>{title}</div>
          </div>
          <div className={classic.metadata}>
            <div className={classic.stage}>
              <DifficultyField {...difficulty} />
              <FieldError path="difficulty" />
            </div>
            <div className={classic.description}>{details}</div>
          </div>
        </>
      ) : (
        <>
          <FormGroup contentClassName={s.field} label={labels.stage} labelFor="stageName" labelInfo="*">
            <StageField compact {...stage} />
            <FieldError path="stage_name" />
          </FormGroup>
          <FormGroup contentClassName={s.field} label={labels.difficulty}>
            <DifficultyPicker {...difficulty} />
            <FieldError path="difficulty" />
          </FormGroup>
          {title}
          {details}
        </>
      )}
      <FormGroup className={legacy ? undefined : s.visibility} contentClassName={s.field} label={labels.visibility}>
        <RadioGroup
          inline
          selectedValue={metadata.visibility}
          onChange={(event) => {
            const visibility = event.currentTarget.value as 'public' | 'private'
            edit((_, set) => {
              set(editorAtoms.metadata, (prev) => ({ ...prev, visibility }))
              return { action: 'update-visibility', desc: i18n.actions.editor2.set_visibility, squashBy: '' }
            })
          }}
        >
          <Radio className={s.choice} value="public">
            {labels.public}
          </Radio>
          <Radio className={s.choice} value="private">
            {labels.private}
            <span className={s.privateNote}>{labels.private_note}</span>
          </Radio>
        </RadioGroup>
      </FormGroup>
      <TypeSwitchConfirmAlert
        pendingType={typeSwitch.pendingType}
        onCancel={typeSwitch.cancel}
        onConfirm={typeSwitch.confirm}
      />
    </div>
  )
})
InfoEditor.displayName = 'InfoEditor'

interface InfoFields extends Pick<ValidatedOperation, 'stage_name' | 'difficulty'> {
  doc: OmitIndexSignature<ValidatedOperation['doc']>
}

const FieldError = ({ path }: { path: Paths<InfoFields> }) => {
  const t = useTranslation()
  const globalErrors = useAtomValue(editorAtoms.visibleGlobalErrors)
  const globalWarnings = useAtomValue(editorAtoms.visibleGlobalWarnings)
  const errors = globalErrors?.filter((e) => e.path && e.path.join('.') === path)
  const warnings = globalWarnings?.filter((e) => e.path && e.path.join('.') === path)
  return (
    <IssuesDisplay
      className={s.error}
      errors={errors?.map((e) => getLabeledPath(t, e.path!) + ': ' + e.message)}
      warnings={warnings?.map((e) => getLabeledPath(t, e.path!) + ': ' + e.message)}
    />
  )
}
