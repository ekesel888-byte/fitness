import { useState, useEffect } from 'react'
import type { AnnotatedExercise } from '../../data/exercises.ts'
import type { SetLog } from '../../db/db.ts'
import { TierBadge } from '../../ui/TierBadge.tsx'
import * as repo from '../../db/repository.ts'

interface Props {
  ex: AnnotatedExercise
  workoutId: number
  onSetLogged: () => void
}

interface LastPerf {
  label: string
}

const s = {
  card: {
    backgroundColor: '#1e293b',
    borderRadius: '10px',
    padding: '12px',
    marginBottom: '12px',
  } as React.CSSProperties,
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '8px',
  } as React.CSSProperties,
  exerciseName: {
    fontSize: '15px',
    fontWeight: 600,
    color: '#e2e8f0',
    flex: 1,
  } as React.CSSProperties,
  lastPerf: {
    fontSize: '12px',
    color: '#64748b',
    marginBottom: '10px',
  } as React.CSSProperties,
  cautionNote: {
    fontSize: '12px',
    color: '#fcd34d',
    backgroundColor: '#422006',
    borderRadius: '6px',
    padding: '4px 8px',
    marginBottom: '8px',
  } as React.CSSProperties,
  logRow: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
  } as React.CSSProperties,
  input: {
    width: '70px',
    padding: '6px 8px',
    borderRadius: '6px',
    border: '1px solid #334155',
    backgroundColor: '#0f172a',
    color: '#e2e8f0',
    fontSize: '14px',
  } as React.CSSProperties,
  inputLabel: {
    fontSize: '12px',
    color: '#94a3b8',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '2px',
  } as React.CSSProperties,
  addSetBtn: {
    padding: '6px 14px',
    borderRadius: '6px',
    border: 'none',
    backgroundColor: '#0284c7',
    color: '#fff',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    alignSelf: 'flex-end' as const,
  } as React.CSSProperties,
  setList: {
    marginTop: '8px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px',
  } as React.CSSProperties,
  setItem: {
    fontSize: '13px',
    color: '#94a3b8',
    padding: '3px 0',
  } as React.CSSProperties,
}

function buildLastPerfLabel(sets: SetLog[]): string {
  if (sets.length === 0) return 'впервые'
  // Take the set with the highest weight as the representative
  const top = sets.reduce((best, s) => (s.weight > best.weight ? s : best), sets[0])
  return `${sets.length}×${top.reps} @ ${top.weight} кг`
}

export function ExerciseLogCard({ ex, workoutId, onSetLogged }: Props) {
  const [lastPerf, setLastPerf] = useState<LastPerf | null>(null)
  const [loggedSets, setLoggedSets] = useState<SetLog[]>([])
  const [reps, setReps] = useState('10')
  const [weight, setWeight] = useState('0')
  const [rpe, setRpe] = useState('')
  const [nextSetIndex, setNextSetIndex] = useState(0)

  // Load last performance on mount
  useEffect(() => {
    repo.lastPerformance(ex.id).then((result) => {
      if (!result) {
        setLastPerf({ label: 'впервые' })
      } else {
        setLastPerf({ label: buildLastPerfLabel(result.sets) })
      }
    })
  }, [ex.id])

  async function handleAddSet() {
    const repsNum = parseInt(reps, 10)
    const weightNum = parseFloat(weight)
    if (isNaN(repsNum) || repsNum <= 0) return
    if (isNaN(weightNum) || weightNum < 0) return

    const rpeNum = rpe.trim() !== '' ? parseFloat(rpe) : undefined

    await repo.logSet({
      workoutId,
      exerciseId: ex.id,
      setIndex: nextSetIndex,
      reps: repsNum,
      weight: weightNum,
      rpe: rpeNum,
    })

    const newSet: SetLog = {
      workoutId,
      exerciseId: ex.id,
      setIndex: nextSetIndex,
      reps: repsNum,
      weight: weightNum,
      rpe: rpeNum,
    }

    setLoggedSets((prev) => [...prev, newSet])
    setNextSetIndex((i) => i + 1)
    onSetLogged()
  }

  return (
    <div style={s.card}>
      <div style={s.header}>
        <TierBadge tier={ex.safety.tier} />
        <span style={s.exerciseName}>{ex.name}</span>
      </div>

      {ex.safety.tier === 'CAUTION' && (
        <div style={s.cautionNote}>⚠️ {ex.safety.reason}</div>
      )}

      <div style={s.lastPerf}>
        прошлый раз: {lastPerf ? lastPerf.label : '…'}
      </div>

      {/* Set input row */}
      <div style={s.logRow}>
        <label style={s.inputLabel}>
          <span>Повторы</span>
          <input
            style={s.input}
            type="number"
            min="1"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
          />
        </label>
        <label style={s.inputLabel}>
          <span>Вес (кг)</span>
          <input
            style={s.input}
            type="number"
            min="0"
            step="0.5"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </label>
        <label style={s.inputLabel}>
          <span>RPE</span>
          <input
            style={{ ...s.input, width: '50px' }}
            type="number"
            min="1"
            max="10"
            step="0.5"
            placeholder="—"
            value={rpe}
            onChange={(e) => setRpe(e.target.value)}
          />
        </label>
        <button style={s.addSetBtn} onClick={handleAddSet}>
          + подход
        </button>
      </div>

      {/* Logged sets */}
      {loggedSets.length > 0 && (
        <div style={s.setList}>
          {loggedSets.map((set, i) => (
            <div key={i} style={s.setItem}>
              Подход {i + 1}: {set.reps} повт × {set.weight} кг
              {set.rpe !== undefined ? ` @ RPE ${set.rpe}` : ''}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
