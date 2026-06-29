import Dexie, { type Table } from 'dexie'

export interface Workout {
  id?: number; date: string; startedAt?: number; endedAt?: number; durationMin?: number
  sessionRPE?: number; wellbeing?: number
  backState?: { painRest?: number; painPost?: number; legSymptoms?: boolean; note?: string }
}
export interface SetLog {
  id?: number; workoutId: number; exerciseId: string; setIndex: number
  reps: number; weight: number; rpe?: number
}
export interface Setting { key: string; value: unknown }

export class RehabDB extends Dexie {
  workouts!: Table<Workout, number>
  setLogs!: Table<SetLog, number>
  settings!: Table<Setting, string>
  constructor() {
    super('rehabgym')
    this.version(1).stores({
      workouts: '++id, date',
      setLogs: '++id, workoutId, exerciseId',
      settings: 'key',
    })
  }
}
export const db = new RehabDB()

// Spec §7: IndexedDB may be unavailable (private mode). Expose availability.
export let dbAvailable = true
export async function openDb(): Promise<boolean> {
  try { await db.open(); dbAvailable = true } catch { dbAvailable = false }
  return dbAvailable
}
