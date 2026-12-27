import s from './OperatorCard.module.css'
import { Icon } from 'components/ui/Icon'
import { Check, Square } from 'lucide-react'
import { FC } from 'react'

import { useTranslation } from 'i18n/i18n'
import { CopilotDocV1 } from 'models/copilot.schema'
import {
  findOperatorsByIdentity,
  getEliteIconUrl,
  getModuleName,
  getSkillCount,
  useLocalizedOperatorName,
} from 'models/operator'

import { MasteryIcon } from './MasteryIcon'
import { OperatorAvatar } from './OperatorAvatar'

export interface OperatorCardSkill {
  skill: number
  skillLevel?: number
}

export const OperatorCard: FC<{
  operator: CopilotDocV1.Operator
  skills?: readonly OperatorCardSkill[]
  modules?: readonly CopilotDocV1.Module[]
}> = ({ operator, skills, modules }) => {
  const t = useTranslation()
  const displayName = useLocalizedOperatorName(operator.name)
  const info = findOperatorsByIdentity(operator)[0]
  const { level, elite, skillLevel, module } = operator.requirements ?? {}
  const selectedSkills =
    skills ?? (operator.skill === undefined ? [] : [{ skill: operator.skill, skillLevel } satisfies OperatorCardSkill])
  const selectedModules = Array.from(
    new Set(
      (modules ?? (module === undefined ? [] : [module])).filter(
        (selectedModule) => selectedModule !== CopilotDocV1.Module.Default,
      ),
    ),
  ).sort((a, b) => a - b)
  const highestSelectedSkill = selectedSkills.reduce((highest, selected) => Math.max(highest, selected.skill), 0)
  const skillCount = Math.max(info ? getSkillCount(info) : 3, highestSelectedSkill, operator.skill ?? 1)

  return (
    <div className={s.card}>
      <div className={s.identity}>
        <div className={s.portrait}>
          <OperatorAvatar
            id={info?.id}
            rarity={info?.rarity}
            className={s.avatar}
            fallback={displayName}
            sourceSize={96}
          />
          {selectedModules.length > 0 && (
            <div className={s.modules}>
              {selectedModules.map((selectedModule) => (
                <span
                  key={selectedModule}
                  className={s.module}
                  title={t.components.viewer.OperationViewer.module_title({
                    count: selectedModule,
                    name: getModuleName(selectedModule),
                  })}
                >
                  {selectedModule === CopilotDocV1.Module.Original ? (
                    <Icon icon={Square} filled />
                  ) : (
                    getModuleName(selectedModule)
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
        <h4 className={s.name}>{displayName}</h4>
        {info && info.prof !== 'TOKEN' && (
          <img className={s.profession} src={'/assets/prof-icons/' + info.prof + '.png'} alt={info.prof} />
        )}
      </div>
      {level !== undefined && elite !== undefined && (
        <div className={s.training}>
          <div className={s.eliteFrame}>
            <img className={s.elite} src={getEliteIconUrl(elite)} alt={t.models.operator.elite({ level: elite })} />
          </div>
          <div className={s.level}>{level}</div>
        </div>
      )}

      <ul className={s.skills}>
        {Array.from({ length: skillCount }, (_, index) => {
          const skillNumber = index + 1
          const selectedSkill = selectedSkills.find((selected) => selected.skill === skillNumber)
          const selected = selectedSkill !== undefined
          return (
            <li
              key={index}
              data-selected={selected || undefined}
              title={t.models.operator.skill_number({ count: skillNumber })}
            >
              <div className={s.skill}>
                {selected &&
                  (selectedSkill.skillLevel === undefined ? (
                    <Icon icon={Check} />
                  ) : selectedSkill.skillLevel <= 7 ? (
                    selectedSkill.skillLevel
                  ) : (
                    <MasteryIcon
                      className={s.mastery}
                      mastery={selectedSkill.skillLevel - 7}
                      subClassName={s.inactive}
                    />
                  ))}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
