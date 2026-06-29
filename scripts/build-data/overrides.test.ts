import { describe, it, expect } from 'vitest'
import { validateOverrides, applyOverride } from './overrides.ts'
import type { Override, SafetyVerdict } from './types.ts'

const ids = new Set(['a', 'b', 'c'])
// 'b' is a STOP exercise; 'a' and 'c' are not
const tierOf = (id: string): 'STOP' | 'CAUTION' | 'FREE' => (id === 'b' ? 'STOP' : 'FREE')

describe('overrides validation', () => {
  it('valid override passes', () => {
    const o: Override[] = [{ exerciseId: 'a', tier: 'FREE', reason: 'cleared' }]
    expect(() => validateOverrides(o, ids, tierOf)).not.toThrow()
  })
  it('dangling exerciseId throws', () => {
    const o: Override[] = [{ exerciseId: 'zzz', tier: 'FREE', reason: 'x' }]
    expect(() => validateOverrides(o, ids, tierOf)).toThrow(/dangling|not found/i)
  })
  it('invalid tier throws', () => {
    const o = [{ exerciseId: 'a', tier: 'MAYBE', reason: 'x' }] as unknown as Override[]
    expect(() => validateOverrides(o, ids, tierOf)).toThrow(/tier/i)
  })
  it('missing reason throws', () => {
    const o = [{ exerciseId: 'a', tier: 'FREE' }] as unknown as Override[]
    expect(() => validateOverrides(o, ids, tierOf)).toThrow(/reason/i)
  })
  it('alternativeId must exist', () => {
    const o: Override[] = [{ exerciseId: 'a', tier: 'CAUTION', reason: 'x', alternativeId: 'zzz' }]
    expect(() => validateOverrides(o, ids, tierOf)).toThrow(/alternative/i)
  })
  it('alternativeId pointing at a STOP exercise throws', () => {
    const o: Override[] = [{ exerciseId: 'a', tier: 'CAUTION', reason: 'x', alternativeId: 'b' }]
    expect(() => validateOverrides(o, ids, tierOf)).toThrow(/alternative.*stop/i)
  })
})

describe('applyOverride', () => {
  it('override replaces verdict and marks confidence', () => {
    const base: SafetyVerdict = { tier: 'CAUTION', reason: 'auto', confidence: 'matched' }
    const o: Override = { exerciseId: 'a', tier: 'FREE', reason: 'cleared by me' }
    const out = applyOverride(base, o)
    expect(out.tier).toBe('FREE')
    expect(out.confidence).toBe('override')
    expect(out.reason).toBe('cleared by me')
  })
})
