import { Link, useNavigate } from 'react-router-dom'
import { useWorkout } from './workoutStore.tsx'
import { TierBadge } from '../../ui/TierBadge.tsx'

const s = {
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    padding: '16px 12px 80px',
  } as React.CSSProperties,
  title: {
    fontSize: '20px',
    fontWeight: 700,
    color: '#e2e8f0',
    margin: '0 0 16px',
  } as React.CSSProperties,
  empty: {
    textAlign: 'center' as const,
    padding: '48px 16px',
    color: '#64748b',
  } as React.CSSProperties,
  emptyLink: {
    display: 'inline-block',
    marginTop: '12px',
    color: '#38bdf8',
    textDecoration: 'none',
    fontSize: '15px',
  } as React.CSSProperties,
  exerciseRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 12px',
    backgroundColor: '#1e293b',
    borderRadius: '8px',
    marginBottom: '8px',
  } as React.CSSProperties,
  exerciseName: {
    flex: 1,
    fontSize: '14px',
    color: '#e2e8f0',
  } as React.CSSProperties,
  cautionNote: {
    fontSize: '11px',
    color: '#fcd34d',
    marginTop: '2px',
  } as React.CSSProperties,
  nameCol: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column' as const,
  } as React.CSSProperties,
  removeBtn: {
    background: 'none',
    border: '1px solid #334155',
    borderRadius: '6px',
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: '12px',
    padding: '3px 8px',
  } as React.CSSProperties,
  startBtn: {
    display: 'block',
    width: '100%',
    padding: '14px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#0284c7',
    color: '#fff',
    fontSize: '16px',
    fontWeight: 600,
    cursor: 'pointer',
    marginTop: '16px',
  } as React.CSSProperties,
  continueNote: {
    padding: '12px',
    borderRadius: '8px',
    backgroundColor: '#052e16',
    color: '#6ee7b7',
    fontSize: '14px',
    textAlign: 'center' as const,
    marginTop: '16px',
  } as React.CSSProperties,
  continueLink: {
    color: '#38bdf8',
    textDecoration: 'none',
    fontWeight: 600,
  } as React.CSSProperties,
}

export default function WorkoutBuilder() {
  const { draftExercises, removeExercise, activeWorkoutId, startSession } = useWorkout()
  const navigate = useNavigate()

  async function handleStart() {
    await startSession()
    navigate('/session')
  }

  // Already in an active session
  if (activeWorkoutId != null) {
    return (
      <div style={s.container}>
        <h1 style={s.title}>Тренировка</h1>
        <div style={s.continueNote}>
          Тренировка уже идёт —{' '}
          <Link to="/session" style={s.continueLink}>продолжить</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={s.container}>
      <h1 style={s.title}>Тренировка</h1>

      {draftExercises.length === 0 ? (
        <div style={s.empty}>
          <p>Упражнений пока нет.</p>
          <Link to="/" style={s.emptyLink}>← Открыть библиотеку</Link>
        </div>
      ) : (
        <>
          {draftExercises.map((ex) => (
            <div key={ex.id} style={s.exerciseRow}>
              <TierBadge tier={ex.safety.tier} />
              <div style={s.nameCol}>
                <span style={s.exerciseName}>{ex.name}</span>
                {ex.safety.tier === 'CAUTION' && (
                  <span style={s.cautionNote}>⚠️ {ex.safety.reason}</span>
                )}
              </div>
              <button
                style={s.removeBtn}
                onClick={() => removeExercise(ex.id)}
                aria-label={`Удалить ${ex.name}`}
              >
                ✕
              </button>
            </div>
          ))}

          <button style={s.startBtn} onClick={handleStart}>
            Начать тренировку ({draftExercises.length})
          </button>
        </>
      )}
    </div>
  )
}
