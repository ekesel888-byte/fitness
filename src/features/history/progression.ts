import type { Workout, SetLog } from '../../db/db.ts'

export interface SetWithDate extends SetLog {
  date: string
}

export interface BestSet {
  workoutId: number
  date: string
  weight: number
  reps: number
}

/**
 * Pure function — groups sets by workoutId, picks the set with max weight*reps
 * per workout, returns array sorted chronologically by date.
 */
export function bestSetPerWorkout(sets: SetWithDate[]): BestSet[] {
  // Group by workoutId
  const byWorkout = new Map<number, SetWithDate[]>()
  for (const s of sets) {
    const existing = byWorkout.get(s.workoutId) ?? []
    existing.push(s)
    byWorkout.set(s.workoutId, existing)
  }

  const result: BestSet[] = []
  for (const [workoutId, wSets] of byWorkout) {
    // "best set" = heaviest weight (ties broken by higher reps)
    const best = wSets.reduce((prev, cur) =>
      cur.weight > prev.weight || (cur.weight === prev.weight && cur.reps > prev.reps) ? cur : prev
    )
    result.push({ workoutId, date: best.date, weight: best.weight, reps: best.reps })
  }

  // Sort chronologically by date
  result.sort((a, b) => a.date.localeCompare(b.date))
  return result
}

export interface PainPoint {
  date: string
  painPost: number
}

/**
 * Pure function — maps workouts (already chronological) to {date, painPost},
 * skipping workouts without backState?.painPost.
 */
export function backPainTrend(workouts: Workout[]): PainPoint[] {
  return workouts
    .filter((w): w is Workout & { date: string; backState: { painPost: number } } =>
      typeof w.date === 'string' && typeof w.backState?.painPost === 'number'
    )
    .map((w) => ({ date: w.date, painPost: w.backState.painPost }))
}
