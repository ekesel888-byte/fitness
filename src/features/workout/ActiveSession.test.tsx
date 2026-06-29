import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ActiveSession from './ActiveSession.tsx'
import { WorkoutContext } from './workoutStore.tsx'
import type { AnnotatedExercise } from '../../data/exercises.ts'
import type { SetLog } from '../../db/db.ts'
import React from 'react'

// ─── Mocks ────────────────────────────────────────────────────────────────────

// vi.mock is hoisted to the top of the file, so we use vi.hoisted() to make
// these variables available inside the factory.
const { mockLogSet, mockLastPerformance } = vi.hoisted(() => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mockLogSet: vi.fn((_arg: any) => Promise.resolve(1)),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mockLastPerformance: vi.fn((_arg: any): any => null),
}))

vi.mock('../../db/repository.ts', () => ({
  logSet: mockLogSet,
  lastPerformance: mockLastPerformance,
  startWorkout: vi.fn(() => Promise.resolve(99)),
}))

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const FREE_EX: AnnotatedExercise = {
  id: 'free-1',
  name: 'Bird Dog',
  safety: { tier: 'FREE', reason: 'Safe for spine rehab', confidence: 'high' },
}

const CAUTION_EX: AnnotatedExercise = {
  id: 'caution-1',
  name: 'Romanian Deadlift',
  safety: { tier: 'CAUTION', reason: 'Осторожность: осевая нагрузка', confidence: 'medium' },
}

/** A prior set returned by lastPerformance */
const PRIOR_SET: SetLog = {
  workoutId: 5,
  exerciseId: 'free-1',
  setIndex: 0,
  reps: 10,
  weight: 12.5,
}

/** Minimal workout context value */
function makeCtx(overrides: Partial<{
  draftExercises: AnnotatedExercise[]
  activeWorkoutId: number | null
  lastFinishedWorkoutId: number | null
}> = {}) {
  return {
    draftExercises: [FREE_EX],
    activeWorkoutId: 7,
    lastFinishedWorkoutId: null,
    addExercise: vi.fn(() => true),
    removeExercise: vi.fn(),
    clearDraft: vi.fn(),
    startSession: vi.fn(() => Promise.resolve(7)),
    endSession: vi.fn(),
    ...overrides,
  }
}

function renderSession(ctxValue = makeCtx()) {
  return render(
    <MemoryRouter initialEntries={['/session']}>
      <WorkoutContext.Provider value={ctxValue}>
        <ActiveSession />
      </WorkoutContext.Provider>
    </MemoryRouter>
  )
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ActiveSession — last performance display', () => {
  beforeEach(() => {
    mockLogSet.mockClear()
    mockLastPerformance.mockClear()
  })

  it('shows "прошлый раз: N×reps @ W кг" when prior data exists', async () => {
    mockLastPerformance.mockResolvedValue({
      workout: { id: 5, date: '2026-06-20', endedAt: Date.now() },
      sets: [PRIOR_SET],
    })

    renderSession()

    await waitFor(() => {
      expect(screen.getByText(/прошлый раз:.*1×10 @ 12\.5 кг/)).toBeInTheDocument()
    })
  })

  it('shows "впервые" when there is no prior performance', async () => {
    mockLastPerformance.mockResolvedValue(null)

    renderSession()

    await waitFor(() => {
      expect(screen.getByText(/прошлый раз:.*впервые/)).toBeInTheDocument()
    })
  })
})

describe('ActiveSession — set logging', () => {
  beforeEach(() => {
    mockLogSet.mockClear()
    mockLastPerformance.mockResolvedValue(null)
  })

  it('calls repo.logSet with correct arguments when "+ подход" is clicked', async () => {
    renderSession()

    await waitFor(() => screen.getAllByText('Bird Dog'))

    // Fill in reps and weight
    const repsInput = screen.getByLabelText(/повторы/i)
    const weightInput = screen.getByLabelText(/вес/i)

    fireEvent.change(repsInput, { target: { value: '8' } })
    fireEvent.change(weightInput, { target: { value: '15' } })

    const addBtn = screen.getByRole('button', { name: /подход/i })
    await act(async () => {
      fireEvent.click(addBtn)
    })

    expect(mockLogSet).toHaveBeenCalledWith(
      expect.objectContaining({
        workoutId: 7,
        exerciseId: 'free-1',
        setIndex: 0,
        reps: 8,
        weight: 15,
      })
    )
  })

  it('increments setIndex on subsequent sets', async () => {
    renderSession()

    await waitFor(() => screen.getAllByText('Bird Dog'))

    const addBtn = screen.getByRole('button', { name: /подход/i })

    await act(async () => { fireEvent.click(addBtn) })
    await act(async () => { fireEvent.click(addBtn) })

    expect(mockLogSet).toHaveBeenCalledTimes(2)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((mockLogSet.mock.calls as any[][])[0][0]).toMatchObject({ setIndex: 0 })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((mockLogSet.mock.calls as any[][])[1][0]).toMatchObject({ setIndex: 1 })
  })
})

describe('ActiveSession — no active workout', () => {
  it('shows fallback UI when activeWorkoutId is null', () => {
    renderSession(makeCtx({ activeWorkoutId: null }))
    expect(screen.getByText(/нет активной тренировки/i)).toBeInTheDocument()
  })
})

describe('ActiveSession — CAUTION exercise', () => {
  it('shows CAUTION warning inline', async () => {
    mockLastPerformance.mockResolvedValue(null)
    renderSession(makeCtx({ draftExercises: [CAUTION_EX] }))

    await waitFor(() => {
      expect(screen.getByText(/Осторожность: осевая нагрузка/)).toBeInTheDocument()
    })
  })
})
