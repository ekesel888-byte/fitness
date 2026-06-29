import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ExerciseDetail from './ExerciseDetail.tsx'
import type { AnnotatedExercise } from '../../data/exercises.ts'

const STOP_EX: AnnotatedExercise = {
  id: 'stop-1',
  name: 'Crunch',
  body_part: 'waist',
  instructions_ru: ['Лечь на спину', 'Поднять корпус'],
  safety: {
    tier: 'STOP',
    reason: 'Противопоказан после операции на позвоночнике',
    confidence: 'high',
  },
}

const FREE_EX: AnnotatedExercise = {
  id: 'free-1',
  name: 'Bird Dog',
  body_part: 'back',
  instructions_ru: ['Встать на четвереньки', 'Вытянуть руку и ногу'],
  safety: {
    tier: 'FREE',
    reason: 'Безопасно для реабилитации позвоночника',
    confidence: 'high',
  },
}

const CAUTION_EX: AnnotatedExercise = {
  id: 'caution-1',
  name: 'Romanian Deadlift',
  body_part: 'upper legs',
  instructions_ru: ['Встать прямо'],
  safety: {
    tier: 'CAUTION',
    reason: 'Требует осторожности: осевая нагрузка на позвоночник',
    confidence: 'medium',
  },
}

vi.mock('../../data/exercises.ts', () => ({
  loadExercises: vi.fn(() => Promise.resolve([STOP_EX, FREE_EX, CAUTION_EX])),
  searchExercises: vi.fn((list: AnnotatedExercise[]) => list),
}))

// Suppress ExerciseGif network noise in tests
vi.mock('../../ui/ExerciseGif.tsx', () => ({
  ExerciseGif: () => null,
}))

function renderDetail(id: string, onAdd = vi.fn()) {
  return render(
    <MemoryRouter initialEntries={[`/exercise/${id}`]}>
      <Routes>
        <Route path="/exercise/:id" element={<ExerciseDetail onAdd={onAdd} />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('ExerciseDetail — STOP exercise', () => {
  it('renders the exercise name', async () => {
    renderDetail('stop-1')
    await waitFor(() => expect(screen.getByText('Crunch')).toBeInTheDocument())
  })

  it('disables the add button', async () => {
    renderDetail('stop-1')
    await waitFor(() => screen.getByText('Crunch'))
    const btn = screen.getByRole('button', { name: /добавить в тренировку/i })
    expect(btn).toBeDisabled()
  })

  it('shows the stop reason', async () => {
    renderDetail('stop-1')
    await waitFor(() => screen.getByText('Crunch'))
    // Reason appears in both the safety section and the fixed alert banner
    const matches = screen.getAllByText('Противопоказан после операции на позвоночнике')
    expect(matches.length).toBeGreaterThanOrEqual(1)
    // At least one instance is the role="alert" banner
    const alertEl = screen.getByRole('alert')
    expect(alertEl).toHaveTextContent('Противопоказан после операции на позвоночнике')
  })
})

describe('ExerciseDetail — FREE exercise', () => {
  it('enables the add button', async () => {
    const onAdd = vi.fn()
    renderDetail('free-1', onAdd)
    await waitFor(() => screen.getByText('Bird Dog'))
    const btn = screen.getByRole('button', { name: /добавить в тренировку/i })
    expect(btn).not.toBeDisabled()
  })

  it('calls onAdd when clicked', async () => {
    const onAdd = vi.fn()
    renderDetail('free-1', onAdd)
    await waitFor(() => screen.getByText('Bird Dog'))
    const btn = screen.getByRole('button', { name: /добавить в тренировку/i })
    fireEvent.click(btn)
    expect(onAdd).toHaveBeenCalledWith(FREE_EX)
  })
})

describe('ExerciseDetail — CAUTION exercise', () => {
  it('enables the button but shows confirm on click', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const onAdd = vi.fn()
    renderDetail('caution-1', onAdd)
    await waitFor(() => screen.getByText('Romanian Deadlift'))

    const btn = screen.getByRole('button', { name: /добавить в тренировку/i })
    expect(btn).not.toBeDisabled()
    fireEvent.click(btn)

    expect(confirmSpy).toHaveBeenCalled()
    // User cancelled → onAdd should NOT be called
    expect(onAdd).not.toHaveBeenCalled()
    confirmSpy.mockRestore()
  })

  it('calls onAdd if user confirms', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onAdd = vi.fn()
    renderDetail('caution-1', onAdd)
    await waitFor(() => screen.getByText('Romanian Deadlift'))

    fireEvent.click(screen.getByRole('button', { name: /добавить в тренировку/i }))
    expect(onAdd).toHaveBeenCalledWith(CAUTION_EX)
    confirmSpy.mockRestore()
  })
})
