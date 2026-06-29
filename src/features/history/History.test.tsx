import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import History from './History.tsx'

// ─── Stubs ────────────────────────────────────────────────────────────────────

const MOCK_WORKOUTS = [
  {
    id: 1,
    date: '2026-06-01',
    startedAt: Date.now() - 3_600_000,
    endedAt: Date.now(),
    durationMin: 45,
    sessionRPE: 7,
    backState: { painPost: 2 },
  },
]

vi.mock('../../db/repository.ts', () => ({
  allWorkouts: vi.fn(() => Promise.resolve(MOCK_WORKOUTS)),
  allSetsForExercise: vi.fn(() => Promise.resolve([])),
}))

vi.mock('../../data/exercises.ts', () => ({
  loadExercises: vi.fn(() => Promise.resolve([
    { id: 'bird-dog', name: 'Bird Dog', safety: { tier: 'FREE', reason: '', confidence: 'high' } },
  ])),
}))

// Stub the dynamic import of db.ts used inside History for listing logged exercise ids
vi.mock('../../db/db.ts', () => ({
  db: {
    setLogs: {
      toArray: vi.fn(() => Promise.resolve([
        // One set for an exercise that no longer exists in the dataset (orphan)
        { id: 1, workoutId: 1, exerciseId: 'deleted-exercise-xyz', setIndex: 0, reps: 10, weight: 20 },
      ])),
    },
  },
  dbAvailable: true,
}))

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('History smoke tests', () => {
  it('renders a session row with date and RPE', async () => {
    render(<History />)
    await waitFor(() => {
      // Date appears in both session list and pain trend — use getAllByText
      const dateCells = screen.getAllByText('2026-06-01')
      expect(dateCells.length).toBeGreaterThan(0)
      // RPE=7 is in the session table
      expect(screen.getAllByText('7').length).toBeGreaterThan(0)
    })
  })

  it('shows orphan exercise label for deleted exercise ids', async () => {
    render(<History />)
    await waitFor(() => {
      // The select option for the orphaned exercise should show the "[удалено: ...]" label
      expect(screen.getByText(/удалено: deleted-exercise-xyz/i)).toBeTruthy()
    })
  })
})
