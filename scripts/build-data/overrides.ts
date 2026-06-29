import type { Override, SafetyVerdict, Tier } from './types.ts'

const TIERS: Tier[] = ['STOP', 'CAUTION', 'FREE']

export function validateOverrides(
  overrides: Override[],
  existingIds: Set<string>,
  autoTierOf: (id: string) => Tier,
): void {
  for (const o of overrides) {
    if (!o.exerciseId || !existingIds.has(o.exerciseId))
      throw new Error(`override dangling/not found: exerciseId "${o?.exerciseId}"`)
    if (!TIERS.includes(o.tier))
      throw new Error(`override invalid tier "${o.tier}" for ${o.exerciseId}`)
    if (!o.reason || typeof o.reason !== 'string')
      throw new Error(`override missing reason for ${o.exerciseId}`)
    if (o.alternativeId) {
      if (!existingIds.has(o.alternativeId))
        throw new Error(`override alternativeId not found: "${o.alternativeId}" for ${o.exerciseId}`)
      if (autoTierOf(o.alternativeId) === 'STOP')
        throw new Error(`override alternativeId points at a STOP exercise: "${o.alternativeId}" for ${o.exerciseId}`)
    }
  }
}

export function applyOverride(base: SafetyVerdict, o: Override): SafetyVerdict {
  return { tier: o.tier, reason: o.reason, confidence: 'override', alternativeId: o.alternativeId }
}

// Returns ids whose override weakens STOP (for review-report flagging)
export function stopBypasses(overrides: Override[], autoTier: (id: string) => Tier): string[] {
  return overrides
    .filter(o => autoTier(o.exerciseId) === 'STOP' && o.tier !== 'STOP')
    .map(o => o.exerciseId)
}
