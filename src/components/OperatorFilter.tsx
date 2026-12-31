import s from './Operations.module.css'
import { Button } from 'components/ui/Button'
import { Checkbox } from 'components/ui/Forms'
import { Dialog, DialogBody, DialogFooter } from 'components/ui/Dialog'
import { H6, Tag } from 'components/ui/Display'
import { Check, Plus, Power, X } from 'lucide-react'
import clsx from 'clsx'
import { useAtom, useAtomValue } from 'jotai'
import { compact } from 'lodash-es'
import { FC, useState } from 'react'

import { languageAtom, useTranslation } from '../i18n/i18n'
import { findOperatorByName } from '../models/operator'
import { DEFAULT_OPERATOR_FILTER, OperatorFilterData, operatorFilterAtom } from '../store/selectedOperators'
import { OperatorAvatar } from './OperatorAvatar'
import { OperatorSelect } from './OperatorSelect'

export function useOperatorFilter() {
  const saved = useAtomValue(operatorFilterAtom)
  const [operatorFilter, setOperatorFilter] = useState(() =>
    saved.save ? saved : { ...DEFAULT_OPERATOR_FILTER, save: false },
  )
  return { operatorFilter, setOperatorFilter }
}

interface OperatorFilterProps {
  className?: string
  filter: OperatorFilterData
  onChange: (filter: OperatorFilterData) => void
}

export const OperatorFilter: FC<OperatorFilterProps> = ({ className, filter, onChange }) => {
  const t = useTranslation().components.OperatorFilter
  const language = useAtomValue(languageAtom)
  const [savedFilter, setSavedFilter] = useAtom(operatorFilterAtom)
  const [draft, setDraft] = useState<OperatorFilterData>()
  const editingFilter = draft ?? filter
  const close = () => setDraft(undefined)
  const groups = (['included', 'excluded'] as const).map((key) => ({
    key,
    operators: compact(filter[key].map(findOperatorByName)),
  }))

  const updateEditingFilter = (key: 'included' | 'excluded', names: string[]) => {
    const other = key === 'included' ? 'excluded' : 'included'
    setDraft({ ...editingFilter, [key]: names, [other]: editingFilter[other].filter((name) => !names.includes(name)) })
  }

  const submit = () => {
    onChange(editingFilter)
    close()

    if (editingFilter.save) {
      setSavedFilter(editingFilter)
    } else if (savedFilter.save) {
      setSavedFilter({
        ...savedFilter,
        save: false,
      })
    }
  }

  const handleEnable = (enabled: boolean) => {
    onChange({ ...filter, enabled })
    if (savedFilter.save) {
      setSavedFilter({ ...savedFilter, enabled })
    }
  }

  return (
    <div className={clsx(s.operatorFilter, className)}>
      {groups.some((group) => group.operators.length) ? (
        <>
          <Button minimal onClick={() => setDraft(filter)} className={s.selection}>
            <div className={clsx(s.facets, !filter.enabled && s.inactive)}>
              {groups.map(({ key, operators }) =>
                operators.map(({ id, name, name_en, rarity }) => (
                  <Tag minimal key={id} className={s.tag} intent={key === 'included' ? 'primary' : 'danger'}>
                    <div className={s[key]}>
                      <OperatorAvatar size="large" id={id} rarity={rarity} />
                      &nbsp;{language === 'en' ? name_en : name}&nbsp;
                    </div>
                  </Tag>
                )),
              )}
            </div>
          </Button>
          <Button
            minimal
            icon={Power}
            title={t.disable_operator_selection}
            active={!filter.enabled}
            onClick={() => handleEnable(!filter.enabled)}
          />
        </>
      ) : (
        <Button minimal className={s.filterButton} icon={Plus} onClick={() => setDraft(filter)}>
          {t.operators}
        </Button>
      )}
      <Dialog isOpen={!!draft} onClose={close} title={t.select_operators}>
        <DialogBody>
          <H6 className={s.prompt}>{t.included_operators}</H6>
          <OperatorSelect
            operators={editingFilter.included}
            onChange={(included) => updateEditingFilter('included', included)}
          />
          <H6 className={s.exclusionPrompt}>{t.excluded_operators}</H6>
          <OperatorSelect
            operators={editingFilter.excluded}
            onChange={(excluded) => updateEditingFilter('excluded', excluded)}
          />
          <p className={s.help}>{t.search_help}</p>
        </DialogBody>
        <DialogFooter
          actions={
            <>
              <Button minimal icon={X} onClick={close}>
                {t.cancel}
              </Button>
              <Button intent="primary" icon={Check} onClick={submit}>
                {t.confirm}
              </Button>
            </>
          }
        >
          <Checkbox
            className={s.remember}
            checked={editingFilter.save}
            onChange={(e) => setDraft({ ...editingFilter, save: e.currentTarget.checked })}
          >
            {t.remember_selection}
          </Checkbox>
        </DialogFooter>
      </Dialog>
    </div>
  )
}
