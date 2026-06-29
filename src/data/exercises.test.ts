import { describe, it, expect } from 'vitest'
import { searchExercises } from './exercises.ts'
import type { AnnotatedExercise } from './exercises.ts'

const data: AnnotatedExercise[] = [
  { id: '1', name: 'Dumbbell Biceps Curl', body_part: 'upper arms', target: 'biceps', equipment: 'dumbbell', safety: { tier: 'FREE', reason: '', confidence: 'allow-check' } },
  { id: '2', name: 'Cable Crunch', body_part: 'waist', target: 'abs', equipment: 'cable', safety: { tier: 'STOP', reason: 'x', confidence: 'matched' } },
  { id: '3', name: 'Seated Cable Row', body_part: 'back', target: 'upper back', equipment: 'cable', safety: { tier: 'CAUTION', reason: 'y', confidence: 'fail-safe-default' } },
] as any

describe('searchExercises', () => {
  it('matches by name substring (case-insensitive)', () =>
    expect(searchExercises(data, { q: 'curl' }).map(e => e.id)).toEqual(['1']))
  it('filters by tier', () =>
    expect(searchExercises(data, { tiers: ['FREE'] }).map(e => e.id)).toEqual(['1']))
  it('filters by body_part', () =>
    expect(searchExercises(data, { bodyPart: 'back' }).map(e => e.id)).toEqual(['3']))
  it('matches by target', () =>
    expect(searchExercises(data, { q: 'abs' }).map(e => e.id)).toEqual(['2']))
  it('matches by equipment via q', () =>
    expect(searchExercises(data, { q: 'dumbbell' }).map(e => e.id)).toEqual(['1']))
  it('filters by equipment param', () =>
    expect(searchExercises(data, { equipment: 'cable' }).map(e => e.id)).toEqual(['2', '3']))
  it('empty query returns all', () =>
    expect(searchExercises(data, {}).length).toBe(3))
})
