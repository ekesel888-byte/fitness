import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import type { AnnotatedExercise } from '../../data/exercises.ts'
import { loadExercises } from '../../data/exercises.ts'
import * as repo from '../../db/repository.ts'

// ─── Persistence ──────────────────────────────────────────────────────────────

export const SESSION_KEY = 'rehabgym:session'

interface PersistedSession {
  draftIds: string[]
  activeWorkoutId: number | null
}

function writeSession(draft: AnnotatedExercise[], activeWorkoutId: number | null): void {
  try {
    const payload: PersistedSession = {
      draftIds: draft.map((e) => e.id),
      activeWorkoutId,
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(payload))
  } catch {
    // private mode / quota exceeded → silently ignore
  }
}

function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    // silently ignore
  }
}

function readSession(): PersistedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !Array.isArray((parsed as PersistedSession).draftIds) ||
      !('activeWorkoutId' in (parsed as object))
    ) {
      return null
    }
    return parsed as PersistedSession
  } catch {
    return null
  }
}

// ─── Context shape ────────────────────────────────────────────────────────────

interface WorkoutStore {
  draftExercises: AnnotatedExercise[]
  activeWorkoutId: number | null
  /** Id of the most recently finished workout — survives endSession so wrap-up can read it */
  lastFinishedWorkoutId: number | null
  /** Returns false if the exercise is STOP (defense-in-depth) or already in draft */
  addExercise: (ex: AnnotatedExercise) => boolean
  removeExercise: (id: string) => void
  clearDraft: () => void
  /** Creates a Dexie workout row, sets activeWorkoutId, resolves to the new id */
  startSession: () => Promise<number>
  endSession: () => void
}

export const WorkoutContext = createContext<WorkoutStore | null>(null)

// ─── Provider ─────────────────────────────────────────────────────────────────

export function WorkoutProvider({ children }: { children: React.ReactNode }) {
  const [draftExercises, setDraftExercises] = useState<AnnotatedExercise[]>([])
  const [activeWorkoutId, setActiveWorkoutId] = useState<number | null>(null)
  const [lastFinishedWorkoutId, setLastFinishedWorkoutId] = useState<number | null>(null)

  // ── Rehydrate on mount ───────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false

    async function rehydrate() {
      const persisted = readSession()
      if (!persisted) return

      const { draftIds, activeWorkoutId: savedWorkoutId } = persisted

      // Verify workout still exists and is not finished
      let verifiedWorkoutId: number | null = null
      if (savedWorkoutId !== null) {
        try {
          const workout = await repo.getWorkout(savedWorkoutId)
          if (workout && workout.endedAt === undefined) {
            verifiedWorkoutId = savedWorkoutId
          } else {
            // Workout missing or already finished → discard persisted session
            clearSession()
            return
          }
        } catch {
          clearSession()
          return
        }
      }

      if (cancelled) return

      // Restore draft exercises, filtering out any STOP exercises (defense-in-depth)
      if (draftIds.length > 0) {
        try {
          const allExercises = await loadExercises()
          const exerciseMap = new Map(allExercises.map((e) => [e.id, e]))
          const restored = draftIds
            .map((id) => exerciseMap.get(id))
            .filter((e): e is AnnotatedExercise => e !== undefined)
            .filter((e) => e.safety.tier !== 'STOP') // defense-in-depth

          if (!cancelled) {
            setDraftExercises(restored)
          }
        } catch {
          // loadExercises failed → skip restoring draft, still restore workoutId if valid
        }
      }

      if (!cancelled && verifiedWorkoutId !== null) {
        setActiveWorkoutId(verifiedWorkoutId)
      }
    }

    rehydrate()
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Persist whenever draft or activeWorkoutId changes ────────────────────────
  // Only write when there is something to persist; otherwise remove the key so
  // that endSession/clearDraft leaves no stale entry in storage.
  useEffect(() => {
    if (draftExercises.length === 0 && activeWorkoutId === null) {
      clearSession()
    } else {
      writeSession(draftExercises, activeWorkoutId)
    }
  }, [draftExercises, activeWorkoutId])

  // ─── Actions ─────────────────────────────────────────────────────────────────

  const addExercise = useCallback((ex: AnnotatedExercise): boolean => {
    // Defense-in-depth: refuse STOP even if the caller forgot to gate at UI level
    if (ex.safety.tier === 'STOP') return false
    // Idempotent – don't add duplicates
    setDraftExercises((prev) => {
      if (prev.some((e) => e.id === ex.id)) return prev
      return [...prev, ex]
    })
    return true
  }, [])

  const removeExercise = useCallback((id: string) => {
    setDraftExercises((prev) => prev.filter((e) => e.id !== id))
  }, [])

  const clearDraft = useCallback(() => {
    setDraftExercises([])
    clearSession()
  }, [])

  const startSession = useCallback(async (): Promise<number> => {
    const today = new Date().toISOString().slice(0, 10) // YYYY-MM-DD
    const id = await repo.startWorkout(today)
    setActiveWorkoutId(id)
    return id
  }, [])

  const endSession = useCallback(() => {
    setLastFinishedWorkoutId(activeWorkoutId)
    setActiveWorkoutId(null)
    setDraftExercises([])
    clearSession()
  }, [activeWorkoutId])

  return (
    <WorkoutContext.Provider
      value={{
        draftExercises,
        activeWorkoutId,
        lastFinishedWorkoutId,
        addExercise,
        removeExercise,
        clearDraft,
        startSession,
        endSession,
      }}
    >
      {children}
    </WorkoutContext.Provider>
  )
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useWorkout(): WorkoutStore {
  const ctx = useContext(WorkoutContext)
  if (!ctx) throw new Error('useWorkout must be used inside <WorkoutProvider>')
  return ctx
}
