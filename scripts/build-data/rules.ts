import type { Rule } from './types.ts'

// STOP — absolute contraindications from .claude/rules/safety-rules.md
// CAUTION — gray zone. Precedence is STOP > CAUTION > FREE (most-restrictive-wins).
export const RULES: Rule[] = [
  // STOP
  // Deadlifts from floor — excludes RDL/stiff-leg variants (those are CAUTION below).
  // Uses negative lookbehind so 'Romanian Deadlift' and 'Stiff Leg Deadlift' don't match.
  { field: 'name', operator: 'regex', value: '(?<!romanian |stiff.?leg |stiff )deadlift', tier: 'STOP', reason: 'Становая с пола: осевая нагрузка + флексия поясницы', alternativeName: 'glute bridge' },
  // Barbell squats and back squats — 'barbell.*(squat)' catches 'Barbell Full Squat'
  { field: 'name', operator: 'regex', value: 'barbell.*(squat)|back squat', tier: 'STOP', reason: 'Приседы со штангой / со спины: осевая нагрузка на позвоночник', alternativeName: 'leg press' },
  { field: 'name', operator: 'contains', value: 'good morning', tier: 'STOP', reason: 'Good morning: нагруженная флексия поясницы' },
  { field: 'name', operator: 'regex', value: 'crunch|sit-?up|russian twist', tier: 'STOP', reason: 'Скручивания/ситапы/твисты: флексия и ротация позвоночника', alternativeName: 'dead bug' },
  { field: 'name', operator: 'regex', value: 'hyperextension|back extension', tier: 'STOP', reason: 'Гиперэкстензии: нагруженная экстензия поясницы' },
  // NOTE: dataset `category` is a body region, not a movement type — olympic lifts are
  // caught by the name regex below, not by a category rule.
  // \\b = word boundary in the compiled regex (single \ at runtime)
  { field: 'name', operator: 'regex', value: '\\bclean\\b|snatch|clean and jerk|power jerk', tier: 'STOP', reason: 'Тяжелоатлетические: осевая + ударная нагрузка' },
  { field: 'name', operator: 'regex', value: 'jump|plyo|box jump|burpee', tier: 'STOP', reason: 'Прыжки/плиометрика: ударная нагрузка' },

  // CAUTION
  { field: 'name', operator: 'regex', value: 'romanian deadlift|rdl|stiff.?leg', tier: 'CAUTION', reason: 'Hip-hinge с опорой/частичный — следи за нейтралью поясницы', alternativeName: 'hip thrust' },
  { field: 'name', operator: 'regex', value: 'standing.*(overhead|military|shoulder) press|overhead press', tier: 'CAUTION', reason: 'Жим стоя над головой: осевая нагрузка стоя', alternativeName: 'seated dumbbell shoulder press' },
  { field: 'target', operator: 'regex', value: 'spine|lower back', tier: 'CAUTION', reason: 'Целевая зона — поясница/спина: контролируй нагрузку' },
  { field: 'body_part', operator: 'contains', value: 'waist', tier: 'CAUTION', reason: 'Зона кора/талии: избегай флексии и ротации под нагрузкой' },
]

// Positive allow-check: confidently FREE only if body_part is in this set
// AND equipment is non-axial. Applied ONLY when no STOP/CAUTION rule matched.
// Values match the real body_part set from exercises.json (10 unique values confirmed):
//   back, cardio, chest, lower arms, lower legs, neck, shoulders, upper arms, upper legs, waist
// 'lower legs', 'neck', 'chest', 'cardio', 'lower arms', 'upper arms' are included as free zones.
// 'shoulders' excluded (overhead press risk), 'back' excluded (spine proximity),
// 'upper legs' excluded (may involve heavy barbell loading), 'waist' excluded (core rotation risk).
export const SAFE_BODYPARTS = new Set([
  'lower arms', 'upper arms', 'chest', 'cardio', 'lower legs', 'neck',
])

// Equipment that imposes axial (spinal compression) load — never FREE even if body_part is safe.
// Trap bar included: partial axial but still significant.
export const AXIAL_EQUIPMENT = new Set([
  'barbell', 'olympic barbell', 'ez barbell', 'trap bar', 'smith machine',
])
