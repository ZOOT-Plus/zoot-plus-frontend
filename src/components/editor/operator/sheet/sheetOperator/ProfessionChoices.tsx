import { useEffect } from 'react'
import { DEFAULTPROFID, DEFAULTSUBPROFID, useOperatorFilterProvider } from './SheetOperatorFilterProvider'
import s from './ProfClassificationWithFilters.module.css'

const labels = new Set<string>(Object.values(DEFAULTPROFID))

// Both layouts use the same options. One stacks them in a sidebar and the other scrolls horizontally.
export function useProfessionChoices(toTop: () => void) {
  const {
    formattedProfessions,
    subProfs,
    useProfFilterState: [
      {
        selectedProf: [profession, branch],
      },
      setProf,
    ],
    useRarityFilterState: [rarity],
  } = useOperatorFilterProvider()

  useEffect(() => {
    toTop()
  }, [toTop, profession, branch, rarity])

  const professions = formattedProfessions.map(({ id, name }) => (
    <li key={id} className={s.profession}>
      <button
        type="button"
        title={name}
        aria-pressed={id === profession}
        onClick={() => setProf({ selectedProf: [id, DEFAULTSUBPROFID.ALL] })}
      >
        {labels.has(id) ? name : <img src={'/assets/prof-icons/' + id + '.png'} alt={name} />}
      </button>
    </li>
  ))
  const branches = subProfs.map(({ id, name }) => (
    <li key={id}>
      <button
        type="button"
        className={s.branch}
        data-long={name.length > 3 || undefined}
        aria-pressed={id === branch}
        onClick={() => setProf({ selectedProf: [profession, id] })}
      >
        {name}
      </button>
    </li>
  ))
  return { profession, professions, branches }
}
