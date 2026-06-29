// FIELD NAMES are snake_case in the real dataset (confirmed):
//   id, name, category, body_part, equipment, instructions, instruction_steps,
//   muscle_group, secondary_muscles, target, image, gif_url, created_at
//   (category is a body region, same value set as body_part — NOT a movement type)
export type Tier = 'STOP' | 'CAUTION' | 'FREE'

export interface Exercise {
  id: string
  name: string
  category?: string
  body_part?: string
  equipment?: string
  instructions?: Record<string, string | string[]>
  instruction_steps?: Record<string, string[]>
  muscle_group?: string
  secondary_muscles?: string[]
  target?: string
  image?: string
  gif_url?: string
  created_at?: string
}

export type Field = 'name' | 'body_part' | 'target' | 'equipment'
export type Operator = 'equals' | 'contains' | 'regex'

export interface Rule {
  field: Field
  operator: Operator
  value: string
  tier: Exclude<Tier, 'FREE'>   // rules only assign STOP or CAUTION
  reason: string
  alternativeName?: string      // resolved to alternativeId in build.ts via name index
}

export type Confidence = 'matched' | 'fail-safe-default' | 'allow-check' | 'override'

export interface SafetyVerdict {
  tier: Tier
  reason: string
  confidence: Confidence
  matchedRule?: string
  alternativeName?: string      // temp: set by classify, resolved away in build.ts
  // Suggested substitute exercise id. NOTE: resolved to the first NON-STOP match,
  // which is typically a CAUTION exercise (not necessarily FREE). The PWA must
  // surface it WITH its own tier/warning — never label it a "safe alternative".
  alternativeId?: string
}

export interface AnnotatedExercise extends Exercise {
  safety: SafetyVerdict
  instructions_ru?: string[]   // populated by translate.ts + merged in build.ts
}

export interface Override {
  exerciseId: string
  tier: Tier
  reason: string
  alternativeId?: string
}
