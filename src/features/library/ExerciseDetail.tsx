import { useState, useEffect, useContext } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { loadExercises } from '../../data/exercises.ts'
import type { AnnotatedExercise } from '../../data/exercises.ts'
import { canAdd } from '../../safety/gate.ts'
import { TierBadge } from '../../ui/TierBadge.tsx'
import { ExerciseGif } from '../../ui/ExerciseGif.tsx'
import { WorkoutContext } from '../workout/workoutStore.tsx'

// Reuse module-level cache from ExerciseList
// We redeclare the same variable pattern here to keep modules independent.
// In practice both modules share the same singleton because loadExercises() caches internally.
type AddHandler = (ex: AnnotatedExercise) => void

interface Props {
  /**
   * Override the add handler (used in tests). When omitted the component reads
   * the workout store directly via useWorkout().
   */
  onAdd?: AddHandler
}

const styles = {
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    paddingBottom: '80px',
  } as React.CSSProperties,

  backLink: {
    display: 'inline-block',
    padding: '10px 12px',
    color: '#38bdf8',
    textDecoration: 'none',
    fontSize: '14px',
  } as React.CSSProperties,

  body: {
    padding: '0 12px 12px',
  } as React.CSSProperties,

  name: {
    margin: '0 0 8px',
    fontSize: '22px',
    fontWeight: 700,
    color: '#e2e8f0',
  } as React.CSSProperties,

  badgeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '12px',
    flexWrap: 'wrap' as const,
  } as React.CSSProperties,

  sectionTitle: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#94a3b8',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    margin: '16px 0 6px',
  } as React.CSSProperties,

  reason: {
    fontSize: '13px',
    color: '#94a3b8',
    lineHeight: '1.5',
  } as React.CSSProperties,

  tagRow: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '6px',
  } as React.CSSProperties,

  tag: {
    padding: '3px 10px',
    borderRadius: '10px',
    backgroundColor: '#1e293b',
    color: '#94a3b8',
    fontSize: '12px',
    border: '1px solid #334155',
  } as React.CSSProperties,

  instructionList: {
    margin: '0',
    paddingLeft: '20px',
    color: '#cbd5e1',
    fontSize: '14px',
    lineHeight: '1.6',
  } as React.CSSProperties,

  instructionText: {
    color: '#cbd5e1',
    fontSize: '14px',
    lineHeight: '1.6',
    margin: '0',
  } as React.CSSProperties,

  altLink: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 14px',
    borderRadius: '8px',
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    textDecoration: 'none',
    color: '#e2e8f0',
    fontSize: '14px',
  } as React.CSSProperties,

  addBtn: (disabled: boolean): React.CSSProperties => ({
    position: 'fixed',
    bottom: 'calc(60px + env(safe-area-inset-bottom))',
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'calc(100% - 24px)',
    maxWidth: '576px',
    padding: '14px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: disabled ? '#1e293b' : '#0284c7',
    color: disabled ? '#475569' : '#fff',
    fontSize: '16px',
    fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer',
  }),

  disabledReason: {
    fontSize: '13px',
    color: '#fca5a5',
    textAlign: 'center' as const,
    padding: '6px 12px',
    position: 'fixed' as const,
    bottom: 'calc(110px + env(safe-area-inset-bottom))',
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'calc(100% - 24px)',
    maxWidth: '576px',
    backgroundColor: '#450a0a',
    borderRadius: '8px',
  } as React.CSSProperties,

  loading: {
    textAlign: 'center' as const,
    padding: '40px',
    color: '#64748b',
  } as React.CSSProperties,
}

function Instructions({ ex }: { ex: AnnotatedExercise }) {
  // Prefer instructions_ru (string[]) → instruction_steps.en (string[]) → instructions.en (string)
  if (ex.instructions_ru && ex.instructions_ru.length > 0) {
    return (
      <ol style={styles.instructionList}>
        {ex.instructions_ru.map((step, i) => (
          <li key={i} style={{ marginBottom: '6px' }}>{step}</li>
        ))}
      </ol>
    )
  }

  const stepsEn = ex.instruction_steps?.en
  if (stepsEn && stepsEn.length > 0) {
    return (
      <ol style={styles.instructionList}>
        {stepsEn.map((step, i) => (
          <li key={i} style={{ marginBottom: '6px' }}>{step}</li>
        ))}
      </ol>
    )
  }

  const textEn = ex.instructions?.en
  if (textEn) {
    return <p style={styles.instructionText}>{textEn}</p>
  }

  return <p style={{ ...styles.instructionText, color: '#475569' }}>Инструкции отсутствуют.</p>
}

interface AltBadgeProps {
  altId: string
  allExercises: AnnotatedExercise[]
}

function AltBadge({ altId, allExercises }: AltBadgeProps) {
  const alt = allExercises.find((e) => e.id === altId)
  if (!alt) return null
  return (
    <Link to={`/exercise/${altId}`} style={styles.altLink}>
      <TierBadge tier={alt.safety.tier} />
      <span>{alt.name}</span>
    </Link>
  )
}

export default function ExerciseDetail({ onAdd }: Props) {
  const { id } = useParams<{ id: string }>()
  const [allExercises, setAllExercises] = useState<AnnotatedExercise[]>([])
  const [loading, setLoading] = useState(true)
  const [added, setAdded] = useState(false)

  // Workout store — may be null if no provider (e.g. in tests that don't wrap with it)
  const workoutCtx = useContext(WorkoutContext)
  const navigate = useNavigate()

  useEffect(() => {
    loadExercises().then((list) => {
      setAllExercises(list)
      setLoading(false)
    })
  }, [])

  if (loading) {
    return <div style={styles.loading}>Загрузка…</div>
  }

  const ex = allExercises.find((e) => e.id === id)

  if (!ex) {
    return (
      <div style={styles.loading}>
        <p style={{ color: '#fca5a5' }}>Упражнение не найдено.</p>
        <Link to="/" style={{ color: '#38bdf8' }}>← Назад</Link>
      </div>
    )
  }

  const decision = canAdd(ex)

  function handleAdd() {
    if (!ex || !decision.allowed) return

    if (decision.warn) {
      const confirmed = window.confirm(`⚠️ ${decision.reason}\n\nДобавить в тренировку?`)
      if (!confirmed) return
    }

    if (onAdd) {
      // Test / override path
      onAdd(ex)
    } else if (workoutCtx) {
      // Real path: use the workout store
      workoutCtx.addExercise(ex)
      setAdded(true)
      // Brief confirmation flash, then navigate to workout builder
      setTimeout(() => navigate('/workout'), 800)
    }
  }

  const alreadyInDraft = workoutCtx?.draftExercises.some((e) => e.id === ex.id) ?? false

  return (
    <div style={styles.container}>
      <Link to="/" style={styles.backLink}>← Библиотека</Link>

      <ExerciseGif ex={ex} />

      <div style={styles.body}>
        <h1 style={styles.name}>{ex.name}</h1>

        <div style={styles.badgeRow}>
          <TierBadge tier={ex.safety.tier} />
          {ex.target && <span style={styles.tag}>{ex.target}</span>}
          {ex.body_part && <span style={styles.tag}>{ex.body_part}</span>}
          {ex.equipment && <span style={styles.tag}>{ex.equipment}</span>}
        </div>

        {/* Safety reason */}
        <p style={styles.sectionTitle}>Безопасность</p>
        <p style={styles.reason}>{ex.safety.reason}</p>

        {/* Secondary muscles */}
        {ex.secondary_muscles && ex.secondary_muscles.length > 0 && (
          <>
            <p style={styles.sectionTitle}>Вторичные мышцы</p>
            <div style={styles.tagRow}>
              {ex.secondary_muscles.map((m) => (
                <span key={m} style={styles.tag}>{m}</span>
              ))}
            </div>
          </>
        )}

        {/* Alternative */}
        {ex.safety.alternativeId && (
          <>
            <p style={styles.sectionTitle}>
              Альтернатива{' '}
              <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'none', letterSpacing: 0 }}>
                (не обязательно безопасна — проверь значок)
              </span>
            </p>
            <AltBadge altId={ex.safety.alternativeId} allExercises={allExercises} />
          </>
        )}

        {/* Instructions */}
        <p style={styles.sectionTitle}>Техника выполнения</p>
        <Instructions ex={ex} />
      </div>

      {/* Fixed add button */}
      {!decision.allowed && (
        <div style={styles.disabledReason} role="alert">
          {decision.reason}
        </div>
      )}

      {/* Inline confirmation toast */}
      {added && (
        <div
          style={{
            position: 'fixed',
            bottom: 'calc(110px + env(safe-area-inset-bottom))',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#052e16',
            color: '#6ee7b7',
            padding: '8px 16px',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: 600,
            zIndex: 100,
          }}
        >
          ✓ Добавлено —{' '}
          <Link to="/workout" style={{ color: '#38bdf8', textDecoration: 'none' }}>
            открыть тренировку
          </Link>
        </div>
      )}

      <button
        onClick={handleAdd}
        disabled={!decision.allowed || alreadyInDraft}
        style={styles.addBtn(!decision.allowed || alreadyInDraft)}
        aria-label="Добавить в тренировку"
        aria-disabled={!decision.allowed || alreadyInDraft}
      >
        {!decision.allowed
          ? 'Нельзя добавить (Стоп)'
          : alreadyInDraft
          ? 'Уже в тренировке'
          : 'Добавить в тренировку'}
      </button>
    </div>
  )
}
