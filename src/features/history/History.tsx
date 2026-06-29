import { useState, useEffect } from 'react'
import { loadExercises, type AnnotatedExercise } from '../../data/exercises.ts'
import * as repo from '../../db/repository.ts'
import type { Workout } from '../../db/db.ts'
import { db } from '../../db/db.ts'
import { bestSetPerWorkout, backPainTrend } from './progression.ts'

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
    marginBottom: '20px',
  } as React.CSSProperties,
  sectionTitle: {
    fontSize: '16px',
    fontWeight: 600,
    color: '#94a3b8',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    marginBottom: '10px',
    marginTop: '28px',
  } as React.CSSProperties,
  table: {
    width: '100%',
    borderCollapse: 'collapse' as const,
    fontSize: '13px',
  } as React.CSSProperties,
  th: {
    textAlign: 'left' as const,
    padding: '6px 8px',
    color: '#64748b',
    borderBottom: '1px solid #1e293b',
    fontWeight: 500,
  } as React.CSSProperties,
  td: {
    padding: '7px 8px',
    color: '#cbd5e1',
    borderBottom: '1px solid #0f172a',
  } as React.CSSProperties,
  emptyNote: {
    color: '#475569',
    fontSize: '14px',
    padding: '12px 0',
  } as React.CSSProperties,
  select: {
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: '6px',
    color: '#e2e8f0',
    padding: '6px 10px',
    fontSize: '14px',
    width: '100%',
    marginBottom: '12px',
  } as React.CSSProperties,
  orphanLabel: {
    color: '#94a3b8',
    fontStyle: 'italic' as const,
    fontSize: '12px',
  } as React.CSSProperties,
  stopBadge: {
    display: 'inline-block',
    marginLeft: '6px',
    padding: '1px 5px',
    borderRadius: '4px',
    backgroundColor: '#7f1d1d',
    color: '#fca5a5',
    fontSize: '11px',
  } as React.CSSProperties,
  sparklineContainer: {
    overflowX: 'auto' as const,
    margin: '8px 0',
  } as React.CSSProperties,
  divider: {
    borderColor: '#1e293b',
    margin: '0',
  } as React.CSSProperties,
}

// ─── Inline sparkline SVG ─────────────────────────────────────────────────────

interface SparkPoint { label: string; value: number }

function Sparkline({ points, color = '#38bdf8' }: { points: SparkPoint[]; color?: string }) {
  if (points.length < 2) return null
  const W = Math.max(200, points.length * 40)
  const H = 60
  const PAD = 8
  const values = points.map((p) => p.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const toX = (i: number) => PAD + (i / (points.length - 1)) * (W - PAD * 2)
  const toY = (v: number) => H - PAD - ((v - min) / range) * (H - PAD * 2)
  const pathD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.value).toFixed(1)}`)
    .join(' ')
  return (
    <div style={s.sparklineContainer}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ display: 'block' }}>
        <path d={pathD} fill="none" stroke={color} strokeWidth="2" />
        {points.map((p, i) => (
          <circle key={i} cx={toX(i)} cy={toY(p.value)} r="3" fill={color} />
        ))}
        {points.map((p, i) => (
          <text
            key={i}
            x={toX(i)}
            y={H - 1}
            textAnchor="middle"
            fontSize="9"
            fill="#64748b"
          >
            {p.label.slice(5)} {/* show MM-DD */}
          </text>
        ))}
        {points.map((p, i) => (
          <text
            key={i}
            x={toX(i)}
            y={toY(p.value) - 5}
            textAnchor="middle"
            fontSize="10"
            fill="#e2e8f0"
          >
            {p.value}
          </text>
        ))}
      </svg>
    </div>
  )
}

// ─── Exercise name helper (orphan/reclassification) ─────────────────────────

function ExerciseName({
  exerciseId,
  exerciseMap,
}: {
  exerciseId: string
  exerciseMap: Map<string, AnnotatedExercise>
}) {
  const ex = exerciseMap.get(exerciseId)
  if (!ex) {
    return <span style={s.orphanLabel}>[ удалено из датасета: {exerciseId} ]</span>
  }
  return (
    <>
      <span>{ex.name}</span>
      {ex.safety.tier === 'STOP' && (
        <span style={s.stopBadge}>&#9888; реклассифицировано в STOP</span>
      )}
    </>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function History() {
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [exerciseMap, setExerciseMap] = useState<Map<string, AnnotatedExercise>>(new Map())
  const [loggedExerciseIds, setLoggedExerciseIds] = useState<string[]>([])
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('')
  const [progressionPoints, setProgressionPoints] = useState<{ date: string; weight: number; reps: number }[]>([])
  const [loading, setLoading] = useState(true)

  // Initial load
  useEffect(() => {
    async function load() {
      const [ws, exercises] = await Promise.all([repo.allWorkouts(), loadExercises()])
      const map = new Map(exercises.map((e) => [e.id, e]))
      setWorkouts(ws)
      setExerciseMap(map)

      // Find exercise ids that have set logs
      const allSets = await db.setLogs.toArray()
      const ids = [...new Set(allSets.map((s) => s.exerciseId))]
      setLoggedExerciseIds(ids)
      setLoading(false)
    }
    load()
  }, [])

  // Load progression data when exercise is selected
  useEffect(() => {
    if (!selectedExerciseId) {
      setProgressionPoints([])
      return
    }
    repo.allSetsForExercise(selectedExerciseId).then((sets) => {
      const best = bestSetPerWorkout(sets)
      setProgressionPoints(best)
    })
  }, [selectedExerciseId])

  const painTrend = backPainTrend(workouts)

  if (loading) {
    return <div style={{ ...s.container, color: '#64748b' }}>Загрузка...</div>
  }

  return (
    <div style={s.container}>
      <h1 style={s.title}>История</h1>

      {/* ── Session list ──────────────────────────────────────────────── */}
      <p style={s.sectionTitle}>Тренировки</p>
      {workouts.length === 0 ? (
        <p style={s.emptyNote}>Тренировок ещё нет.</p>
      ) : (
        <table style={s.table}>
          <thead>
            <tr>
              <th style={s.th}>Дата</th>
              <th style={s.th}>Мин</th>
              <th style={s.th}>RPE</th>
            </tr>
          </thead>
          <tbody>
            {[...workouts].reverse().map((w) => (
              <tr key={w.id}>
                <td style={s.td}>{w.date}</td>
                <td style={s.td}>{w.durationMin ?? '—'}</td>
                <td style={s.td}>{w.sessionRPE ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <hr style={{ ...s.divider, marginTop: '20px' }} />

      {/* ── Exercise progression ──────────────────────────────────────── */}
      <p style={s.sectionTitle}>Прогрессия по упражнению</p>
      {loggedExerciseIds.length === 0 ? (
        <p style={s.emptyNote}>Нет данных о подходах.</p>
      ) : (
        <>
          <select
            style={s.select}
            value={selectedExerciseId}
            onChange={(e) => setSelectedExerciseId(e.target.value)}
            aria-label="Выберите упражнение"
          >
            <option value="">— выберите упражнение —</option>
            {loggedExerciseIds.map((id) => {
              const ex = exerciseMap.get(id)
              return (
                <option key={id} value={id}>
                  {ex ? ex.name : `[удалено: ${id}]`}
                </option>
              )
            })}
          </select>

          {selectedExerciseId && (
            <>
              {/* Orphan / STOP badge for selected exercise */}
              <div style={{ marginBottom: '8px' }}>
                <ExerciseName exerciseId={selectedExerciseId} exerciseMap={exerciseMap} />
              </div>

              {progressionPoints.length === 0 ? (
                <p style={s.emptyNote}>Нет данных для выбранного упражнения.</p>
              ) : progressionPoints.length === 1 ? (
                <table style={s.table}>
                  <thead>
                    <tr>
                      <th style={s.th}>Дата</th>
                      <th style={s.th}>Лучший вес (кг)</th>
                      <th style={s.th}>Повт.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {progressionPoints.map((p, i) => (
                      <tr key={i}>
                        <td style={s.td}>{p.date}</td>
                        <td style={s.td}>{p.weight}</td>
                        <td style={s.td}>{p.reps}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <>
                  <Sparkline
                    points={progressionPoints.map((p) => ({ label: p.date, value: p.weight }))}
                  />
                  <table style={s.table}>
                    <thead>
                      <tr>
                        <th style={s.th}>Дата</th>
                        <th style={s.th}>Лучший вес (кг)</th>
                        <th style={s.th}>Повт.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {progressionPoints.map((p, i) => (
                        <tr key={i}>
                          <td style={s.td}>{p.date}</td>
                          <td style={s.td}>{p.weight}</td>
                          <td style={s.td}>{p.reps}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </>
          )}
        </>
      )}

      <hr style={{ ...s.divider, marginTop: '20px' }} />

      {/* ── Back pain trend ───────────────────────────────────────────── */}
      <p style={s.sectionTitle}>Боль в спине</p>
      {painTrend.length === 0 ? (
        <p style={s.emptyNote}>Нет данных о боли.</p>
      ) : (
        <>
          {painTrend.length >= 2 && (
            <Sparkline
              points={painTrend.map((p) => ({ label: p.date, value: p.painPost }))}
              color="#f87171"
            />
          )}
          <table style={s.table}>
            <thead>
              <tr>
                <th style={s.th}>Дата</th>
                <th style={s.th}>Боль после (0–10)</th>
              </tr>
            </thead>
            <tbody>
              {painTrend.map((p, i) => (
                <tr key={i}>
                  <td style={s.td}>{p.date}</td>
                  <td style={s.td}>{p.painPost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}
