import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ExerciseList from './ExerciseList.tsx'
import type { AnnotatedExercise } from '../../data/exercises.ts'

// Stub repository so getSetting (used for phase toggle) doesn't hit real IndexedDB
vi.mock('../../db/repository.ts', () => ({
  getSetting: vi.fn((_key: string, fallback: unknown) => Promise.resolve(fallback)),
  setSetting: vi.fn(() => Promise.resolve()),
}))

// Must be at top level — vi.mock is hoisted
vi.mock('../../data/exercises.ts', () => {
  const FREE = (id: string, name: string, body_part: string): AnnotatedExercise => ({
    id,
    name,
    body_part,
    safety: { tier: 'FREE', reason: 'OK', confidence: 'high' },
  })

  const exercises: AnnotatedExercise[] = [
    FREE('1', 'Bicep Curl', 'upper arms'),
    FREE('2', 'Hammer Curl', 'upper arms'),
    FREE('3', 'Squat', 'upper legs'),
  ]

  return {
    loadExercises: vi.fn(() => Promise.resolve(exercises)),
    searchExercises: vi.fn(
      (list: AnnotatedExercise[], { q }: { q?: string }) => {
        if (!q) return list
        const lower = q.toLowerCase()
        return list.filter((e) => e.name.toLowerCase().includes(lower))
      }
    ),
  }
})

// Reset module cache between tests by patching the internal
beforeEach(() => {
  // The module caches _cachedList at module level; re-importing resets it.
  // Since vitest caches modules, we rely on the mock returning fresh data.
})

function renderList() {
  return render(
    <MemoryRouter>
      <ExerciseList />
    </MemoryRouter>
  )
}

describe('ExerciseList', () => {
  it('shows all exercises after load', async () => {
    renderList()
    await waitFor(() => {
      expect(screen.getByText('Bicep Curl')).toBeInTheDocument()
      expect(screen.getByText('Hammer Curl')).toBeInTheDocument()
      expect(screen.getByText('Squat')).toBeInTheDocument()
    })
  })

  it('filters by search query "curl"', async () => {
    renderList()
    await waitFor(() => screen.getByText('Bicep Curl'))

    const input = screen.getByRole('searchbox')
    fireEvent.change(input, { target: { value: 'curl' } })

    await waitFor(() => {
      expect(screen.getByText('Bicep Curl')).toBeInTheDocument()
      expect(screen.getByText('Hammer Curl')).toBeInTheDocument()
      expect(screen.queryByText('Squat')).not.toBeInTheDocument()
    })
  })
})
