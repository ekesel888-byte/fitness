import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act, waitFor } from '@testing-library/react'
import { WorkoutProvider, useWorkout, SESSION_KEY } from './workoutStore.tsx'
import type { AnnotatedExercise } from '../../data/exercises.ts'
import React from 'react'

// ─── Mock repo ────────────────────────────────────────────────────────────────

vi.mock('../../db/repository.ts', () => ({
  startWorkout: vi.fn(() => Promise.resolve(42)),
  logSet: vi.fn(() => Promise.resolve(1)),
  lastPerformance: vi.fn(() => Promise.resolve(null)),
  getWorkout: vi.fn(() => Promise.resolve(undefined)),
}))

vi.mock('../../data/exercises.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/exercises.ts')>()
  return {
    ...actual,
    loadExercises: vi.fn(() => Promise.resolve([])),
  }
})

// ─── Helpers ──────────────────────────────────────────────────────────────────

import * as repo from '../../db/repository.ts'
import * as exercisesModule from '../../data/exercises.ts'

const STOP_EX: AnnotatedExercise = {
  id: 'stop-1',
  name: 'Crunch',
  safety: { tier: 'STOP', reason: 'Contraindicated: axial spinal load', confidence: 'high' },
}

const FREE_EX: AnnotatedExercise = {
  id: 'free-1',
  name: 'Bird Dog',
  safety: { tier: 'FREE', reason: 'Safe for spine rehab', confidence: 'high' },
}

const FREE_EX2: AnnotatedExercise = {
  id: 'free-2',
  name: 'Dead Bug',
  safety: { tier: 'FREE', reason: 'Safe for spine rehab', confidence: 'high' },
}

/** Renders a component that exposes the workout store via a ref */
function renderStore() {
  type StoreRef = ReturnType<typeof useWorkout>
  const storeRef = { current: null as StoreRef | null }

  function Probe() {
    storeRef.current = useWorkout()
    return null
  }

  render(
    <WorkoutProvider>
      <Probe />
    </WorkoutProvider>
  )

  return storeRef
}

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  // Default mock: repo.startWorkout returns 42
  vi.mocked(repo.startWorkout).mockResolvedValue(42)
  // Default mock: getWorkout returns undefined (no workout)
  vi.mocked(repo.getWorkout).mockResolvedValue(undefined)
  // Default mock: loadExercises returns empty array
  vi.mocked(exercisesModule.loadExercises).mockResolvedValue([])
})

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('workoutStore — defense-in-depth STOP block', () => {
  it('addExercise returns false and does not add a STOP exercise', () => {
    const storeRef = renderStore()

    let result: boolean | undefined
    act(() => {
      result = storeRef.current!.addExercise(STOP_EX)
    })

    expect(result).toBe(false)
    expect(storeRef.current!.draftExercises).toHaveLength(0)
  })

  it('addExercise returns true and adds a FREE exercise', () => {
    const storeRef = renderStore()

    let result: boolean | undefined
    act(() => {
      result = storeRef.current!.addExercise(FREE_EX)
    })

    expect(result).toBe(true)
    expect(storeRef.current!.draftExercises).toHaveLength(1)
    expect(storeRef.current!.draftExercises[0].id).toBe('free-1')
  })

  it('addExercise is idempotent — does not add the same exercise twice', () => {
    const storeRef = renderStore()

    act(() => {
      storeRef.current!.addExercise(FREE_EX)
      storeRef.current!.addExercise(FREE_EX)
    })

    expect(storeRef.current!.draftExercises).toHaveLength(1)
  })
})

describe('workoutStore — removeExercise and clearDraft', () => {
  it('removeExercise removes the exercise by id', () => {
    const storeRef = renderStore()

    act(() => {
      storeRef.current!.addExercise(FREE_EX)
      storeRef.current!.addExercise(FREE_EX2)
    })
    expect(storeRef.current!.draftExercises).toHaveLength(2)

    act(() => {
      storeRef.current!.removeExercise('free-1')
    })
    expect(storeRef.current!.draftExercises).toHaveLength(1)
    expect(storeRef.current!.draftExercises[0].id).toBe('free-2')
  })

  it('clearDraft empties the draft', () => {
    const storeRef = renderStore()

    act(() => {
      storeRef.current!.addExercise(FREE_EX)
      storeRef.current!.addExercise(FREE_EX2)
    })
    expect(storeRef.current!.draftExercises).toHaveLength(2)

    act(() => {
      storeRef.current!.clearDraft()
    })
    expect(storeRef.current!.draftExercises).toHaveLength(0)
  })
})

describe('workoutStore — startSession and endSession', () => {
  it('startSession sets activeWorkoutId from repo', async () => {
    const storeRef = renderStore()

    await act(async () => {
      await storeRef.current!.startSession()
    })

    expect(storeRef.current!.activeWorkoutId).toBe(42)
  })

  it('endSession clears activeWorkoutId and draft', async () => {
    const storeRef = renderStore()

    await act(async () => {
      storeRef.current!.addExercise(FREE_EX)
      await storeRef.current!.startSession()
    })

    expect(storeRef.current!.activeWorkoutId).toBe(42)
    expect(storeRef.current!.draftExercises).toHaveLength(1)

    act(() => {
      storeRef.current!.endSession()
    })

    expect(storeRef.current!.activeWorkoutId).toBeNull()
    expect(storeRef.current!.draftExercises).toHaveLength(0)
  })
})

// ─── Persistence tests ────────────────────────────────────────────────────────

describe('workoutStore — localStorage persistence', () => {
  it('persists draftIds and activeWorkoutId after addExercise + startSession', async () => {
    const storeRef = renderStore()

    await act(async () => {
      storeRef.current!.addExercise(FREE_EX)
      await storeRef.current!.startSession()
    })

    const raw = localStorage.getItem(SESSION_KEY)
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw!)
    expect(parsed.draftIds).toContain('free-1')
    expect(parsed.activeWorkoutId).toBe(42)
  })

  it('endSession clears the persisted session key', async () => {
    const storeRef = renderStore()

    await act(async () => {
      storeRef.current!.addExercise(FREE_EX)
      await storeRef.current!.startSession()
    })

    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull()

    act(() => {
      storeRef.current!.endSession()
    })

    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
  })

  it('clearDraft clears the persisted session key', async () => {
    const storeRef = renderStore()

    act(() => {
      storeRef.current!.addExercise(FREE_EX)
    })

    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull()

    act(() => {
      storeRef.current!.clearDraft()
    })

    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
  })
})

describe('workoutStore — rehydration on mount', () => {
  it('restores draft and activeWorkoutId when workout is unfinished', async () => {
    // Pre-populate localStorage with a persisted session
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ draftIds: ['free-1'], activeWorkoutId: 99 })
    )

    // Mock: workout 99 exists and is NOT finished (no endedAt)
    vi.mocked(repo.getWorkout).mockResolvedValue({
      id: 99,
      date: '2026-06-29',
      startedAt: Date.now(),
    } as any)

    // Mock: loadExercises returns FREE_EX so we can look it up
    vi.mocked(exercisesModule.loadExercises).mockResolvedValue([FREE_EX])

    const storeRef = renderStore()

    // Wait for the async rehydrate effect to settle
    await waitFor(() => {
      expect(storeRef.current!.activeWorkoutId).toBe(99)
    })

    expect(storeRef.current!.draftExercises).toHaveLength(1)
    expect(storeRef.current!.draftExercises[0].id).toBe('free-1')
  })

  it('discards persisted session when workout is already finished', async () => {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ draftIds: ['free-1'], activeWorkoutId: 99 })
    )

    // Mock: workout 99 exists but HAS endedAt → finished
    vi.mocked(repo.getWorkout).mockResolvedValue({
      id: 99,
      date: '2026-06-29',
      startedAt: Date.now() - 3600_000,
      endedAt: Date.now() - 1800_000,
    } as any)

    vi.mocked(exercisesModule.loadExercises).mockResolvedValue([FREE_EX])

    const storeRef = renderStore()

    // Wait long enough for any async effect to run
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50))
    })

    // Should NOT restore anything
    expect(storeRef.current!.activeWorkoutId).toBeNull()
    expect(storeRef.current!.draftExercises).toHaveLength(0)
    // Key should be cleared
    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
  })

  it('discards persisted session when workout is missing from repo', async () => {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ draftIds: ['free-1'], activeWorkoutId: 999 })
    )

    // Mock: workout not found
    vi.mocked(repo.getWorkout).mockResolvedValue(undefined)
    vi.mocked(exercisesModule.loadExercises).mockResolvedValue([FREE_EX])

    const storeRef = renderStore()

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50))
    })

    expect(storeRef.current!.activeWorkoutId).toBeNull()
    expect(storeRef.current!.draftExercises).toHaveLength(0)
    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
  })

  it('filters out STOP exercises from rehydrated draft (defense-in-depth)', async () => {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ draftIds: ['free-1', 'stop-1'], activeWorkoutId: 77 })
    )

    vi.mocked(repo.getWorkout).mockResolvedValue({
      id: 77,
      date: '2026-06-29',
      startedAt: Date.now(),
    } as any)

    // loadExercises returns both FREE and STOP
    vi.mocked(exercisesModule.loadExercises).mockResolvedValue([FREE_EX, STOP_EX])

    const storeRef = renderStore()

    await waitFor(() => {
      expect(storeRef.current!.activeWorkoutId).toBe(77)
    })

    // STOP_EX must be filtered out
    expect(storeRef.current!.draftExercises).toHaveLength(1)
    expect(storeRef.current!.draftExercises[0].id).toBe('free-1')
    expect(storeRef.current!.draftExercises.map((e) => e.id)).not.toContain('stop-1')
  })
})
