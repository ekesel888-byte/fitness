import { describe, it, expect } from 'vitest'
import { classify } from './classify.ts'
import type { Exercise } from './types.ts'

const ex = (p: Partial<Exercise>): Exercise =>
  ({ id: 'x', name: '', ...p }) as Exercise

describe('safety classifier — golden set', () => {
  it('barbell full squat -> STOP', () =>
    expect(classify(ex({ name: 'Barbell Full Squat' })).tier).toBe('STOP'))
  it('conventional deadlift -> STOP', () =>
    expect(classify(ex({ name: 'Conventional Deadlift' })).tier).toBe('STOP'))
  it('good morning -> STOP', () =>
    expect(classify(ex({ name: 'Barbell Good Morning' })).tier).toBe('STOP'))
  it('crunch -> STOP', () =>
    expect(classify(ex({ name: 'Cable Crunch' })).tier).toBe('STOP'))
  it('hyperextension -> STOP', () =>
    expect(classify(ex({ name: 'Hyperextension (Back Extension)' })).tier).toBe('STOP'))
  it('power clean -> STOP (by name, not category)', () =>
    expect(classify(ex({ name: 'Power Clean' })).tier).toBe('STOP'))
  it('box jump -> STOP', () =>
    expect(classify(ex({ name: 'Box Jump' })).tier).toBe('STOP'))
  it('russian twist -> STOP', () =>
    expect(classify(ex({ name: 'Weighted Russian Twist' })).tier).toBe('STOP'))
  it('sit-up -> STOP', () =>
    expect(classify(ex({ name: 'Decline Sit-up' })).tier).toBe('STOP'))

  it('dumbbell RDL -> CAUTION (not STOP)', () =>
    expect(classify(ex({ name: 'Dumbbell Romanian Deadlift' })).tier).toBe('CAUTION'))
  it('standing overhead press -> CAUTION', () =>
    expect(classify(ex({ name: 'Standing Barbell Overhead Press' })).tier).toBe('CAUTION'))
  it('exercise targeting lower back -> CAUTION', () =>
    expect(classify(ex({ name: 'Seated Back Machine', target: 'spine' })).tier).toBe('CAUTION'))
  it('pure waist body_part -> CAUTION', () =>
    expect(classify(ex({ name: 'Air Bicycle', body_part: 'waist' })).tier).toBe('CAUTION'))

  it('seated cable row -> FREE', () =>
    expect(classify(ex({ name: 'Seated Cable Row', body_part: 'upper arms', equipment: 'cable' })).tier).toBe('FREE'))
  it('dumbbell biceps curl -> FREE', () =>
    expect(classify(ex({ name: 'Dumbbell Biceps Curl', body_part: 'upper arms', equipment: 'dumbbell' })).tier).toBe('FREE'))

  it('unknown exercise -> CAUTION (fail-safe)', () => {
    const v = classify(ex({ name: 'Zorblax Maneuver 3000', body_part: 'unknown' }))
    expect(v.tier).toBe('CAUTION')
    expect(v.confidence).toBe('fail-safe-default')
  })

  it('precedence: deadlift targeting spine -> STOP', () =>
    expect(classify(ex({ name: 'Conventional Deadlift', target: 'spine' })).tier).toBe('STOP'))
  it('safe body_part but spine target -> CAUTION (not FREE)', () =>
    expect(classify(ex({ name: 'Wrist Roller', body_part: 'lower arms', target: 'spine' })).tier).toBe('CAUTION'))
})

describe('classifier against real data', () => {
  it('every record classifies; FREE never comes from fail-safe (skips if raw-cache absent)', async () => {
    const { readFile } = await import('node:fs/promises')
    const { existsSync } = await import('node:fs')
    const raw = new URL('../../raw-cache/exercises.json', import.meta.url)
    if (!existsSync(raw)) { console.warn('raw-cache missing — run `npm run data:fetch` first; skipping'); return }
    const data: Exercise[] = JSON.parse(await readFile(raw, 'utf8'))
    for (const e of data) {
      const v = classify(e)
      expect(['STOP', 'CAUTION', 'FREE']).toContain(v.tier)
      if (v.tier === 'FREE') expect(v.confidence).toBe('allow-check')
    }
  })
})
