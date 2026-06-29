import type { AnnotatedExercise } from '../data/exercises.ts'

export interface AddDecision {
  allowed: boolean
  tier: string
  warn: boolean
  reason: string
  alternativeId?: string
}

export function canAdd(ex: AnnotatedExercise): AddDecision {
  const { tier, reason, alternativeId } = ex.safety
  return {
    allowed: tier !== 'STOP',
    tier,
    warn: tier === 'CAUTION',
    reason,
    alternativeId,
  }
}
