import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWorkout } from './workoutStore.tsx'
import * as repo from '../../db/repository.ts'
import type { Workout } from '../../db/db.ts'

// ─── Styles ──────────────────────────────────────────────────────────────────

const s = {
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    padding: '16px 12px 90px',
  } as React.CSSProperties,
  title: {
    fontSize: '22px',
    fontWeight: 700,
    color: '#e2e8f0',
    marginBottom: '24px',
  } as React.CSSProperties,
  section: {
    marginBottom: '20px',
  } as React.CSSProperties,
  label: {
    display: 'block',
    fontSize: '14px',
    color: '#94a3b8',
    marginBottom: '6px',
  } as React.CSSProperties,
  sliderRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  } as React.CSSProperties,
  slider: {
    flex: 1,
    accentColor: '#38bdf8',
  } as React.CSSProperties,
  value: {
    minWidth: '28px',
    textAlign: 'right' as const,
    fontWeight: 600,
    color: '#38bdf8',
    fontSize: '16px',
  } as React.CSSProperties,
  toggle: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    cursor: 'pointer',
  } as React.CSSProperties,
  toggleBtn: (active: boolean): React.CSSProperties => ({
    width: '44px',
    height: '24px',
    borderRadius: '12px',
    border: 'none',
    backgroundColor: active ? '#0f766e' : '#334155',
    position: 'relative',
    cursor: 'pointer',
    transition: 'background-color 0.2s',
    flexShrink: 0,
  }),
  toggleKnob: (active: boolean): React.CSSProperties => ({
    position: 'absolute',
    top: '3px',
    left: active ? '23px' : '3px',
    width: '18px',
    height: '18px',
    borderRadius: '50%',
    backgroundColor: '#e2e8f0',
    transition: 'left 0.2s',
  }),
  textarea: {
    width: '100%',
    minHeight: '80px',
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: '8px',
    color: '#e2e8f0',
    padding: '10px',
    fontSize: '14px',
    resize: 'vertical' as const,
    boxSizing: 'border-box' as const,
  } as React.CSSProperties,
  durationBadge: {
    display: 'inline-block',
    padding: '4px 10px',
    borderRadius: '6px',
    backgroundColor: '#1e293b',
    color: '#38bdf8',
    fontWeight: 600,
    fontSize: '15px',
  } as React.CSSProperties,
  saveBtn: {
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
  noSession: {
    textAlign: 'center' as const,
    padding: '48px 16px',
    color: '#64748b',
  } as React.CSSProperties,
  divider: {
    borderColor: '#1e293b',
    margin: '20px 0',
  } as React.CSSProperties,
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function SessionWrapUp() {
  const { lastFinishedWorkoutId } = useWorkout()
  const navigate = useNavigate()

  const [workout, setWorkout] = useState<Workout | null>(null)
  const [painRest, setPainRest] = useState(0)
  const [painPost, setPainPost] = useState(0)
  const [legSymptoms, setLegSymptoms] = useState(false)
  const [note, setNote] = useState('')
  const [sessionRPE, setSessionRPE] = useState(5)
  const [wellbeing, setWellbeing] = useState(5)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (lastFinishedWorkoutId == null) return
    repo.getWorkout(lastFinishedWorkoutId).then((w) => setWorkout(w ?? null))
  }, [lastFinishedWorkoutId])

  if (lastFinishedWorkoutId == null) {
    return (
      <div style={s.noSession}>
        <p>Нет завершённой тренировки.</p>
        <button
          onClick={() => navigate('/workout')}
          style={{ color: '#38bdf8', background: 'none', border: 'none', cursor: 'pointer', fontSize: '15px' }}
        >
          ← К тренировке
        </button>
      </div>
    )
  }

  const durationMin = workout?.startedAt
    ? Math.round((Date.now() - workout.startedAt) / 60_000)
    : undefined

  async function handleSave() {
    if (saving || lastFinishedWorkoutId == null) return
    setSaving(true)
    try {
      await repo.finishWorkout(lastFinishedWorkoutId, {
        durationMin,
        sessionRPE,
        wellbeing,
        backState: { painRest, painPost, legSymptoms, note: note.trim() || undefined },
      })
      // Increment backup-nudge counter
      const count = await repo.getSetting<number>('finishedCount', 0)
      await repo.setSetting('finishedCount', count + 1)
      navigate('/history')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={s.container}>
      <h1 style={s.title}>Итоги тренировки</h1>

      {durationMin !== undefined && (
        <div style={s.section}>
          <span style={s.label}>Продолжительность</span>
          <span style={s.durationBadge}>{durationMin} мин</span>
        </div>
      )}

      <hr style={s.divider} />

      {/* Pain at rest */}
      <div style={s.section}>
        <label style={s.label}>Боль в покое (0–10)</label>
        <div style={s.sliderRow}>
          <input
            type="range" min={0} max={10} value={painRest}
            onChange={(e) => setPainRest(Number(e.target.value))}
            style={s.slider}
            aria-label="Боль в покое"
          />
          <span style={s.value}>{painRest}</span>
        </div>
      </div>

      {/* Pain post-session */}
      <div style={s.section}>
        <label style={s.label}>Боль после тренировки (0–10)</label>
        <div style={s.sliderRow}>
          <input
            type="range" min={0} max={10} value={painPost}
            onChange={(e) => setPainPost(Number(e.target.value))}
            style={s.slider}
            aria-label="Боль после тренировки"
          />
          <span style={s.value}>{painPost}</span>
        </div>
      </div>

      {/* Leg symptoms toggle */}
      <div style={s.section}>
        <div style={s.toggle} onClick={() => setLegSymptoms((v) => !v)}>
          <button
            style={s.toggleBtn(legSymptoms)}
            aria-pressed={legSymptoms}
            aria-label="Симптомы в ногах"
            type="button"
          >
            <span style={s.toggleKnob(legSymptoms)} />
          </button>
          <span style={{ color: '#e2e8f0', fontSize: '14px' }}>
            Симптомы в ногах (боль/онемение/слабость)
          </span>
        </div>
      </div>

      <hr style={s.divider} />

      {/* Session RPE */}
      <div style={s.section}>
        <label style={s.label}>RPE сессии (1–10)</label>
        <div style={s.sliderRow}>
          <input
            type="range" min={1} max={10} value={sessionRPE}
            onChange={(e) => setSessionRPE(Number(e.target.value))}
            style={s.slider}
            aria-label="RPE сессии"
          />
          <span style={s.value}>{sessionRPE}</span>
        </div>
      </div>

      {/* Wellbeing */}
      <div style={s.section}>
        <label style={s.label}>Самочувствие (1–10)</label>
        <div style={s.sliderRow}>
          <input
            type="range" min={1} max={10} value={wellbeing}
            onChange={(e) => setWellbeing(Number(e.target.value))}
            style={s.slider}
            aria-label="Самочувствие"
          />
          <span style={s.value}>{wellbeing}</span>
        </div>
      </div>

      <hr style={s.divider} />

      {/* Note */}
      <div style={s.section}>
        <label style={s.label}>Заметка (необязательно)</label>
        <textarea
          style={s.textarea}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Что было сложно, что заметил..."
        />
      </div>

      <button style={s.saveBtn} onClick={handleSave} disabled={saving}>
        {saving ? 'Сохраняю...' : 'Сохранить'}
      </button>
    </div>
  )
}
