import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { db } from './db.ts'
import * as repo from './repository.ts'

beforeEach(async () => { await db.delete(); await db.open() })

describe('repository', () => {
  it('creates and reads a workout', async () => {
    const id = await repo.startWorkout('2026-06-29')
    const w = await repo.getWorkout(id)
    expect(w?.date).toBe('2026-06-29')
  })
  it('logs sets and reads them back ordered', async () => {
    const id = await repo.startWorkout('2026-06-29')
    await repo.logSet({ workoutId: id, exerciseId: 'e1', setIndex: 0, reps: 10, weight: 20, rpe: 7 })
    await repo.logSet({ workoutId: id, exerciseId: 'e1', setIndex: 1, reps: 9, weight: 20, rpe: 8 })
    const sets = await repo.setsForWorkout(id)
    expect(sets.map(s => s.setIndex)).toEqual([0, 1])
  })
  it('lastPerformance returns prior FINISHED workout sets, or null', async () => {
    expect(await repo.lastPerformance('e1')).toBeNull()
    const w1 = await repo.startWorkout('2026-06-20')
    await repo.logSet({ workoutId: w1, exerciseId: 'e1', setIndex: 0, reps: 10, weight: 20, rpe: 7 })
    await repo.finishWorkout(w1, { durationMin: 30 })
    const w2 = await repo.startWorkout('2026-06-29')
    await repo.logSet({ workoutId: w2, exerciseId: 'e1', setIndex: 0, reps: 11, weight: 22, rpe: 7 })
    const last = await repo.lastPerformance('e1')
    expect(last?.sets[0].weight).toBe(20)
  })
  it('ignores unfinished workouts (current session is not its own "last time")', async () => {
    const w1 = await repo.startWorkout('2026-06-29')
    await repo.logSet({ workoutId: w1, exerciseId: 'e1', setIndex: 0, reps: 10, weight: 25, rpe: 7 })
    expect(await repo.lastPerformance('e1')).toBeNull()
  })
})
