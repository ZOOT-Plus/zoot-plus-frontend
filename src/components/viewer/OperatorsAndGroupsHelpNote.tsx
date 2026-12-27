import { Callout } from 'components/ui/Display'
import { Icon } from 'components/ui/Icon'
import { CircleHelp } from 'lucide-react'
import { useTranslation } from '../../i18n/i18n'
import s from './OperatorsAndGroupsHelpNote.module.css'

/** 「干员与干员组」区块标题右侧的说明提示，作业详情与作业集详情共用 */
export function OperatorsAndGroupsHelpNote() {
  const t = useTranslation()

  return (
    <details className={s.note}>
      <summary className={s.toggle}>
        <Icon icon={CircleHelp} size={14} className={s.icon} />
        {/* 视觉隐藏文本而非 aria-label：<summary> 的内容命名（name from content）有全组合 AT 实测支持，aria-label 无直接测试矩阵 */}
        <span className={s.label}>{t.components.viewer.OperatorsAndGroupsHelpNote.toggle_label}</span>
      </summary>
      <Callout intent="primary" icon={null} className={s.explanation}>
        <p>
          {t.components.viewer.OperatorsAndGroupsHelpNote.note.jsx({
            operators: (s) => <b>{s}</b>,
            groups: (s) => <b>{s}</b>,
          })}
        </p>
      </Callout>
    </details>
  )
}
