import { describe, it, expect } from 'vitest'
import { canAdd } from './gate.ts'

const mk = (tier: string, alternativeId?: string) =>
  ({ id: 'x', name: 'n', safety: { tier, reason: 'r', confidence: 'matched', alternativeId } }) as any

describe('safety gate', () => {
  it('blocks STOP exercises', () => {
    const r = canAdd(mk('STOP', 'alt1'))
    expect(r.allowed).toBe(false); expect(r.tier).toBe('STOP'); expect(r.alternativeId).toBe('alt1')
  })
  it('allows CAUTION but flags warn', () => {
    const r = canAdd(mk('CAUTION')); expect(r.allowed).toBe(true); expect(r.warn).toBe(true)
  })
  it('allows FREE without warning', () => {
    const r = canAdd(mk('FREE')); expect(r.allowed).toBe(true); expect(r.warn).toBe(false)
  })
})
