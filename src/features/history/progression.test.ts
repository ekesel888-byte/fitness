import { describe, it, expect } from 'vitest'
import { bestSetPerWorkout, backPainTrend } from './progression.ts'

describe('progression', () => {
  it('bestSetPerWorkout returns top weight*reps per workout, chronological', () => {
    const sets = [
      { workoutId: 1, date: '2026-06-01', reps: 10, weight: 20 },
      { workoutId: 1, date: '2026-06-01', reps: 8, weight: 24 },
      { workoutId: 2, date: '2026-06-08', reps: 10, weight: 22 },
    ]
    const out = bestSetPerWorkout(sets as any)
    expect(out.map(p => p.weight)).toEqual([24, 22])
  })
  it('backPainTrend maps workouts to {date, painPost}', () => {
    const ws = [
      { date: '2026-06-01', backState: { painPost: 3 } },
      { date: '2026-06-08', backState: { painPost: 2 } },
    ]
    expect(backPainTrend(ws as any)).toEqual([
      { date: '2026-06-01', painPost: 3 }, { date: '2026-06-08', painPost: 2 },
    ])
  })
})
