import { db, type Workout, type SetLog } from './db.ts'

export async function startWorkout(date: string): Promise<number> {
  return db.workouts.add({ date, startedAt: Date.now() })
}

export async function getWorkout(id: number): Promise<Workout | undefined> {
  return db.workouts.get(id)
}

export async function logSet(set: Omit<SetLog, 'id'>): Promise<number> {
  return db.setLogs.add(set)
}

export async function setsForWorkout(workoutId: number): Promise<SetLog[]> {
  const sets = await db.setLogs.where('workoutId').equals(workoutId).toArray()
  return sets.sort((a, b) => a.setIndex - b.setIndex)
}

export async function finishWorkout(id: number, patch: Partial<Workout>): Promise<void> {
  await db.workouts.update(id, { ...patch, endedAt: Date.now() })
}

export async function lastPerformance(
  exerciseId: string
): Promise<{ workout: Workout; sets: SetLog[] } | null> {
  // Find all set logs for this exercise
  const allSets = await db.setLogs.where('exerciseId').equals(exerciseId).toArray()
  if (allSets.length === 0) return null

  // Get unique workoutIds that have sets for this exercise
  const workoutIds = [...new Set(allSets.map(s => s.workoutId))]

  // Load those workouts and filter to only FINISHED ones (endedAt is set)
  const workouts = await db.workouts.bulkGet(workoutIds)
  const finishedWorkouts = workouts.filter(
    (w): w is Workout & { id: number; endedAt: number } =>
      w !== undefined && w.endedAt !== undefined
  )

  if (finishedWorkouts.length === 0) return null

  // Pick the most recently finished workout
  finishedWorkouts.sort((a, b) => b.endedAt - a.endedAt)
  const latest = finishedWorkouts[0]

  const sets = allSets
    .filter(s => s.workoutId === latest.id)
    .sort((a, b) => a.setIndex - b.setIndex)

  return { workout: latest, sets }
}

// Settings helpers
export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key)
  return row !== undefined ? (row.value as T) : fallback
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value })
}

// History helpers

/** Returns all finished workouts (endedAt set), sorted chronologically by date. */
export async function allWorkouts(): Promise<Workout[]> {
  const all = await db.workouts.orderBy('date').toArray()
  return all.filter((w) => w.endedAt !== undefined)
}

/** Returns all set logs for an exercise, joined with the workout date. */
export async function allSetsForExercise(
  exerciseId: string
): Promise<(SetLog & { date: string })[]> {
  const sets = await db.setLogs.where('exerciseId').equals(exerciseId).toArray()
  if (sets.length === 0) return []

  const workoutIds = [...new Set(sets.map((s) => s.workoutId))]
  const workouts = await db.workouts.bulkGet(workoutIds)
  const dateById = new Map<number, string>()
  for (const w of workouts) {
    if (w?.id !== undefined) dateById.set(w.id, w.date)
  }

  return sets
    .filter((s) => dateById.has(s.workoutId))
    .map((s) => ({ ...s, date: dateById.get(s.workoutId)! }))
    .sort((a, b) => a.date.localeCompare(b.date))
}
