export interface AnnotatedExercise {
  id: string
  name: string
  category?: string
  body_part?: string
  equipment?: string
  target?: string
  muscle_group?: string
  secondary_muscles?: string[]
  image?: string
  created_at?: string
  instructions?: Record<string, string>
  instruction_steps?: Record<string, string[]>
  instructions_ru?: string[]
  gif_url?: string
  safety: {
    tier: 'STOP' | 'CAUTION' | 'FREE'
    reason: string
    confidence: string
    matchedRule?: string
    alternativeId?: string
  }
}

interface ExercisesJson {
  safetySource: { hash: string; date: string }
  exercises: AnnotatedExercise[]
}

let _fetchPromise: Promise<ExercisesJson> | null = null

function fetchJson(): Promise<ExercisesJson> {
  if (!_fetchPromise) {
    _fetchPromise = fetch(import.meta.env.BASE_URL + 'data/exercises.annotated.json').then(
      (r) => r.json() as Promise<ExercisesJson>
    )
  }
  return _fetchPromise
}

export async function loadExercises(): Promise<AnnotatedExercise[]> {
  const json = await fetchJson()
  return json.exercises
}

export async function loadSafetySource(): Promise<{ hash: string; date: string }> {
  const json = await fetchJson()
  return json.safetySource
}

export interface SearchParams {
  q?: string
  tiers?: Array<'STOP' | 'CAUTION' | 'FREE'>
  bodyPart?: string
  equipment?: string
}

export function searchExercises(
  list: AnnotatedExercise[],
  params: SearchParams
): AnnotatedExercise[] {
  const { q, tiers, bodyPart, equipment } = params

  const qLower = q ? q.toLowerCase() : null

  return list.filter((ex) => {
    // text query: match name, target, or equipment substring
    if (qLower !== null) {
      const nameMatch = ex.name?.toLowerCase().includes(qLower) ?? false
      const targetMatch = ex.target?.toLowerCase().includes(qLower) ?? false
      const equipmentMatch = ex.equipment?.toLowerCase().includes(qLower) ?? false
      if (!nameMatch && !targetMatch && !equipmentMatch) return false
    }

    // tier filter
    if (tiers && tiers.length > 0) {
      if (!tiers.includes(ex.safety.tier)) return false
    }

    // bodyPart exact match (lowercased)
    if (bodyPart !== undefined) {
      if ((ex.body_part?.toLowerCase() ?? '') !== bodyPart.toLowerCase()) return false
    }

    // equipment exact match (lowercased)
    if (equipment !== undefined) {
      if ((ex.equipment?.toLowerCase() ?? '') !== equipment.toLowerCase()) return false
    }

    return true
  })
}
