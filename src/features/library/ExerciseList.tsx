import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { loadExercises, searchExercises } from '../../data/exercises.ts'
import type { AnnotatedExercise } from '../../data/exercises.ts'
import { TierBadge } from '../../ui/TierBadge.tsx'
import { getSetting } from '../../db/repository.ts'

// Module-level cache so re-mounting doesn't refetch
let _cachedList: AnnotatedExercise[] | null = null

type Tier = 'STOP' | 'CAUTION' | 'FREE'

const ALL_TIERS: Tier[] = ['FREE', 'CAUTION', 'STOP']
const PAGE_SIZE = 100

const styles = {
  container: {
    padding: '12px',
    maxWidth: '600px',
    margin: '0 auto',
  } as React.CSSProperties,

  title: {
    margin: '0 0 12px',
    fontSize: '20px',
    fontWeight: 700,
    color: '#e2e8f0',
  } as React.CSSProperties,

  searchInput: {
    width: '100%',
    boxSizing: 'border-box' as const,
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #334155',
    backgroundColor: '#1e293b',
    color: '#e2e8f0',
    fontSize: '15px',
    outline: 'none',
    marginBottom: '10px',
  } as React.CSSProperties,

  chipRow: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '6px',
    marginBottom: '10px',
  } as React.CSSProperties,

  chip: (active: boolean): React.CSSProperties => ({
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: 500,
    cursor: 'pointer',
    border: '1px solid',
    borderColor: active ? '#38bdf8' : '#334155',
    backgroundColor: active ? '#0c4a6e' : '#1e293b',
    color: active ? '#38bdf8' : '#94a3b8',
    userSelect: 'none',
  }),

  count: {
    fontSize: '12px',
    color: '#64748b',
    marginBottom: '8px',
  } as React.CSSProperties,

  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 14px',
    borderRadius: '8px',
    backgroundColor: '#1e293b',
    marginBottom: '6px',
    textDecoration: 'none',
    color: 'inherit',
    cursor: 'pointer',
  } as React.CSSProperties,

  rowLeft: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '3px',
    minWidth: 0,
    flex: 1,
  } as React.CSSProperties,

  rowName: {
    fontSize: '14px',
    fontWeight: 500,
    color: '#e2e8f0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  } as React.CSSProperties,

  rowSub: {
    fontSize: '12px',
    color: '#64748b',
  } as React.CSSProperties,

  moreBtn: {
    width: '100%',
    padding: '12px',
    marginTop: '8px',
    borderRadius: '8px',
    border: '1px solid #334155',
    backgroundColor: '#1e293b',
    color: '#94a3b8',
    fontSize: '14px',
    cursor: 'pointer',
  } as React.CSSProperties,

  loading: {
    textAlign: 'center' as const,
    padding: '40px',
    color: '#64748b',
  } as React.CSSProperties,
}

export default function ExerciseList() {
  const [allExercises, setAllExercises] = useState<AnnotatedExercise[]>(_cachedList ?? [])
  const [loading, setLoading] = useState(_cachedList === null)
  const [error, setError] = useState<string | null>(null)

  // Phase 1 hides CAUTION by default (adjacent-segment disease risk)
  const [currentPhase, setCurrentPhase] = useState<number>(1)

  const [q, setQ] = useState('')
  const [activeTiers, setActiveTiers] = useState<Tier[]>([])
  const [activeBodyPart, setActiveBodyPart] = useState<string | undefined>(undefined)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  useEffect(() => {
    // Load phase setting on mount
    getSetting<number>('currentPhase', 1).then(setCurrentPhase)
  }, [])

  useEffect(() => {
    if (_cachedList !== null) return
    loadExercises()
      .then((list) => {
        _cachedList = list
        setAllExercises(list)
        setLoading(false)
      })
      .catch((e) => {
        setError(String(e))
        setLoading(false)
      })
  }, [])

  // Distinct body parts, sorted
  const bodyParts = useMemo(() => {
    const set = new Set<string>()
    for (const ex of allExercises) {
      if (ex.body_part) set.add(ex.body_part.toLowerCase())
    }
    return Array.from(set).sort()
  }, [allExercises])

  // When Phase 1 and no explicit tier filter is set, exclude CAUTION tier by default
  const effectiveTiers = useMemo((): Tier[] | undefined => {
    if (activeTiers.length > 0) return activeTiers // user override takes precedence
    if (currentPhase === 1) return ['FREE', 'STOP'] // Phase 1: hide CAUTION
    return undefined // no filter
  }, [activeTiers, currentPhase])

  const filtered = useMemo(() => {
    return searchExercises(allExercises, {
      q: q.trim() || undefined,
      tiers: effectiveTiers,
      bodyPart: activeBodyPart,
    })
  }, [allExercises, q, effectiveTiers, activeBodyPart])

  // Reset visible count when filters change
  const filterKey = `${q}|${activeTiers.join(',')}|${activeBodyPart}|${currentPhase}`
  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [filterKey]) // eslint-disable-line react-hooks/exhaustive-deps

  function toggleTier(tier: Tier) {
    setActiveTiers((prev) =>
      prev.includes(tier) ? prev.filter((t) => t !== tier) : [...prev, tier]
    )
  }

  function toggleBodyPart(bp: string) {
    setActiveBodyPart((prev) => (prev === bp ? undefined : bp))
  }

  if (loading) {
    return <div style={styles.loading}>Загрузка упражнений…</div>
  }

  if (error) {
    return <div style={{ ...styles.loading, color: '#fca5a5' }}>Ошибка: {error}</div>
  }

  const visible = filtered.slice(0, visibleCount)

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Библиотека упражнений</h1>

      <input
        type="search"
        placeholder="Поиск по названию, мышце, оборудованию…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        style={styles.searchInput}
        aria-label="Поиск упражнений"
      />

      {/* Tier chips */}
      <div style={styles.chipRow} role="group" aria-label="Фильтр по уровню безопасности">
        {ALL_TIERS.map((tier) => (
          <button
            key={tier}
            onClick={() => toggleTier(tier)}
            style={styles.chip(activeTiers.includes(tier))}
            aria-pressed={activeTiers.includes(tier)}
          >
            {tier === 'FREE' ? 'Можно' : tier === 'CAUTION' ? 'Осторожно' : 'Стоп'}
          </button>
        ))}
      </div>

      {/* Body part chips */}
      <div style={styles.chipRow} role="group" aria-label="Фильтр по части тела">
        {bodyParts.map((bp) => (
          <button
            key={bp}
            onClick={() => toggleBodyPart(bp)}
            style={styles.chip(activeBodyPart === bp)}
            aria-pressed={activeBodyPart === bp}
          >
            {bp}
          </button>
        ))}
      </div>

      <p style={styles.count}>
        {filtered.length === allExercises.length
          ? `${allExercises.length} упражнений`
          : `${filtered.length} из ${allExercises.length}`}
      </p>

      {/* Exercise rows */}
      {visible.map((ex) => (
        <Link key={ex.id} to={`/exercise/${ex.id}`} style={styles.row}>
          <div style={styles.rowLeft}>
            <span style={styles.rowName}>{ex.name}</span>
            {ex.body_part && (
              <span style={styles.rowSub}>{ex.body_part}</span>
            )}
          </div>
          <TierBadge tier={ex.safety.tier} />
        </Link>
      ))}

      {/* Load more */}
      {visibleCount < filtered.length && (
        <button
          style={styles.moreBtn}
          onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
        >
          Показать ещё ({filtered.length - visibleCount})
        </button>
      )}
    </div>
  )
}
