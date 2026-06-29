import { describe, it, expect } from 'vitest'
import { mergeImport } from './backup.ts'

describe('mergeImport', () => {
  it('adds new and updates existing by id, never drops local-only', () => {
    const local = [{ id: 1, date: 'a' }, { id: 2, date: 'b' }]
    const incoming = [{ id: 2, date: 'B2' }, { id: 3, date: 'c' }]
    const { merged, added, updated } = mergeImport(local as any, incoming as any)
    expect(merged.find(w => w.id === 1)).toBeTruthy()      // local-only preserved
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((merged.find(w => w.id === 2) as any).date).toBe('B2')  // updated
    expect(added).toBe(1); expect(updated).toBe(1)
  })

  it('preserves all local rows when incoming is empty', () => {
    const local = [{ id: 1, date: 'x' }, { id: 2, date: 'y' }]
    const { merged, added, updated } = mergeImport(local as any, [] as any)
    expect(merged.length).toBe(2)
    expect(added).toBe(0)
    expect(updated).toBe(0)
  })

  it('all incoming are new when local is empty', () => {
    const incoming = [{ id: 10, date: 'z' }, { id: 20, date: 'w' }]
    const { merged, added, updated } = mergeImport([] as any, incoming as any)
    expect(merged.length).toBe(2)
    expect(added).toBe(2)
    expect(updated).toBe(0)
  })
})
