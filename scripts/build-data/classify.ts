import type { Exercise, Rule, SafetyVerdict } from './types.ts'
import { RULES, SAFE_BODYPARTS, AXIAL_EQUIPMENT } from './rules.ts'

const norm = (s: unknown): string =>
  String(s ?? '').toLowerCase().trim().replace(/\s+/g, ' ')

function matches(ex: Exercise, rule: Rule): boolean {
  const hay = norm((ex as unknown as Record<string, unknown>)[rule.field])
  const needle = norm(rule.value)
  if (!hay) return false
  switch (rule.operator) {
    case 'equals': return hay === needle
    case 'contains': return hay.includes(needle)
    // Use rule.value (original) not needle (normalized) — normalizing the pattern string could corrupt it; 'i' flag handles case.
    case 'regex': return new RegExp(rule.value, 'i').test(hay)
  }
}

export function classify(ex: Exercise): SafetyVerdict {
  // Precedence: STOP > CAUTION > FREE (most-restrictive-wins)
  const stop = RULES.find(r => r.tier === 'STOP' && matches(ex, r))
  if (stop) return {
    tier: 'STOP',
    reason: stop.reason,
    confidence: 'matched',
    matchedRule: `${stop.field}:${stop.value}`,
    alternativeName: stop.alternativeName,
  }

  const caution = RULES.find(r => r.tier === 'CAUTION' && matches(ex, r))
  if (caution) return {
    tier: 'CAUTION',
    reason: caution.reason,
    confidence: 'matched',
    matchedRule: `${caution.field}:${caution.value}`,
    alternativeName: caution.alternativeName,
  }

  // Positive allow-check (only reached when no STOP/CAUTION rule matched)
  const bp = norm(ex.body_part)
  const eq = norm(ex.equipment)
  if (SAFE_BODYPARTS.has(bp) && !AXIAL_EQUIPMENT.has(eq)) {
    return { tier: 'FREE', reason: 'Безопасная зона, не осевое оборудование', confidence: 'allow-check' }
  }

  // Fail-safe default
  return { tier: 'CAUTION', reason: 'Не распознано правилами — по умолчанию осторожно', confidence: 'fail-safe-default' }
}
