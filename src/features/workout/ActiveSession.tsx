import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWorkout } from './workoutStore.tsx'
import { ExerciseLogCard } from './ExerciseLogCard.tsx'

const s = {
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    padding: '16px 12px 90px',
  } as React.CSSProperties,
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '16px',
  } as React.CSSProperties,
  title: {
    fontSize: '20px',
    fontWeight: 700,
    color: '#e2e8f0',
    margin: 0,
  } as React.CSSProperties,
  timer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  } as React.CSSProperties,
  timerDisplay: {
    fontVariantNumeric: 'tabular-nums' as const,
    fontSize: '18px',
    color: '#38bdf8',
    fontWeight: 600,
    minWidth: '50px',
    textAlign: 'right' as const,
  } as React.CSSProperties,
  restBtn: {
    padding: '5px 12px',
    borderRadius: '6px',
    border: '1px solid #334155',
    backgroundColor: '#1e293b',
    color: '#94a3b8',
    fontSize: '13px',
    cursor: 'pointer',
  } as React.CSSProperties,
  noSession: {
    textAlign: 'center' as const,
    padding: '48px 16px',
    color: '#64748b',
  } as React.CSSProperties,
  finishBtn: {
    position: 'fixed' as const,
    bottom: 'calc(60px + env(safe-area-inset-bottom))',
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'calc(100% - 24px)',
    maxWidth: '576px',
    padding: '14px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#0f766e',
    color: '#fff',
    fontSize: '16px',
    fontWeight: 600,
    cursor: 'pointer',
  } as React.CSSProperties,
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

export default function ActiveSession() {
  const { draftExercises, activeWorkoutId, endSession } = useWorkout()
  const navigate = useNavigate()

  // Rest timer state
  const [restSeconds, setRestSeconds] = useState(0)
  const [restRunning, setRestRunning] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const resetRestTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setRestSeconds(0)
    setRestRunning(false)
  }, [])

  const startRestTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setRestSeconds(0)
    setRestRunning(true)
    intervalRef.current = setInterval(() => {
      setRestSeconds((s) => s + 1)
    }, 1000)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [])

  // Auto-reset timer when a set is logged
  const handleSetLogged = useCallback(() => {
    resetRestTimer()
  }, [resetRestTimer])

  function handleFinish() {
    resetRestTimer()
    endSession()
    navigate('/wrapup')
  }

  if (activeWorkoutId == null) {
    return (
      <div style={s.noSession}>
        <p>Нет активной тренировки.</p>
        <button
          onClick={() => navigate('/workout')}
          style={{ color: '#38bdf8', background: 'none', border: 'none', cursor: 'pointer', fontSize: '15px' }}
        >
          ← К тренировке
        </button>
      </div>
    )
  }

  return (
    <div style={s.container}>
      <div style={s.header}>
        <h1 style={s.title}>Идёт тренировка</h1>

        {/* Rest timer */}
        <div style={s.timer}>
          {restRunning && (
            <span style={s.timerDisplay} aria-label="Таймер отдыха">
              {formatTime(restSeconds)}
            </span>
          )}
          <button
            style={s.restBtn}
            onClick={restRunning ? resetRestTimer : startRestTimer}
            aria-label={restRunning ? 'Сбросить таймер' : 'Начать отдых'}
          >
            {restRunning ? 'Сброс' : 'Отдых'}
          </button>
        </div>
      </div>

      {draftExercises.map((ex) => (
        <ExerciseLogCard
          key={ex.id}
          ex={ex}
          workoutId={activeWorkoutId}
          onSetLogged={handleSetLogged}
        />
      ))}

      <button style={s.finishBtn} onClick={handleFinish}>
        Завершить тренировку
      </button>
    </div>
  )
}
