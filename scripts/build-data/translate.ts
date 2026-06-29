/**
 * translate.ts — cached, incremental RU translation of exercise instruction steps.
 *
 * Usage:   npm run data:translate
 * Non-fatal: if ANTHROPIC_API_KEY is absent, logs a warning and exits 0.
 * Incremental: only translates exercises not already in the cache file.
 * Default sample limit: first 5 FREE exercises (override with TRANSLATE_LIMIT=N).
 */

import Anthropic from '@anthropic-ai/sdk'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import type { AnnotatedExercise } from './types.ts'

// ── Paths ────────────────────────────────────────────────────────────────────
const root = new URL('../../', import.meta.url)
const annotatedPath = new URL('public/data/exercises.annotated.json', root)
const cachePath     = new URL('data/translations.ru.json', root)

// ── Config ───────────────────────────────────────────────────────────────────
const MODEL = 'claude-haiku-4-5' as const   // cheap model for translation
const SAMPLE_LIMIT = Number(process.env.TRANSLATE_LIMIT ?? '5')

// ── Guard: API key ────────────────────────────────────────────────────────────
const apiKey = process.env.ANTHROPIC_API_KEY
if (!apiKey) {
  console.warn(
    '[translate] WARNING: ANTHROPIC_API_KEY is not set. ' +
    'Skipping RU translation (non-fatal). ' +
    'Set the key and re-run `npm run data:translate` to populate the cache.'
  )
  process.exit(0)
}

const client = new Anthropic({ apiKey })

// ── Guard: annotated dataset must exist (run data:build first) ─────────────────
if (!existsSync(annotatedPath)) {
  console.error('[translate] exercises.annotated.json not found — run `npm run data:build` first.')
  process.exit(1)
}

// ── Load data ─────────────────────────────────────────────────────────────────
const { exercises }: { exercises: AnnotatedExercise[] } =
  JSON.parse(await readFile(annotatedPath, 'utf8'))

// Load or initialise cache
type Cache = Record<string, string[]>
let cache: Cache = {}
if (existsSync(cachePath)) {
  cache = JSON.parse(await readFile(cachePath, 'utf8')) as Cache
}

// ── Select exercises to translate ─────────────────────────────────────────────
// Translate FREE exercises only (cheapest, safest subset); skip already cached.
const freeExercises = exercises.filter(e => e.safety.tier === 'FREE')
const toTranslate   = freeExercises
  .filter(e => !(e.id in cache))
  .slice(0, SAMPLE_LIMIT)

if (toTranslate.length === 0) {
  console.log(`[translate] All ${freeExercises.length} FREE exercises already in cache. Nothing to do.`)
  process.exit(0)
}

console.log(
  `[translate] Cache has ${Object.keys(cache).length} entries. ` +
  `Translating ${toTranslate.length} new exercises (limit=${SAMPLE_LIMIT}) using ${MODEL}…`
)

// ── Translation helper ────────────────────────────────────────────────────────
async function translateSteps(exercise: AnnotatedExercise): Promise<string[]> {
  // Prefer instruction_steps.en (structured), fall back to splitting instructions.en
  const steps: string[] | string | undefined =
    exercise.instruction_steps?.en ?? exercise.instructions?.en

  if (!steps || (Array.isArray(steps) && steps.length === 0)) {
    return []
  }

  const stepsArray: string[] = Array.isArray(steps)
    ? steps
    : [steps]

  const numbered = stepsArray.map((s, i) => `${i + 1}. ${s}`).join('\n')

  const prompt =
    `Translate the following numbered exercise instruction steps from English to Russian. ` +
    `Return ONLY the translated numbered list in the exact same format (1. … 2. … etc.). ` +
    `No extra text, no markdown, no explanations.\n\n${numbered}`

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = response.content
    .filter(b => b.type === 'text')
    .map(b => (b as { type: 'text'; text: string }).text)
    .join('')
    .trim()

  // Parse "1. step\n2. step\n..." back into an array
  const parsed = text
    .split('\n')
    .filter(line => /^\d+\.\s/.test(line.trim()))
    .map(line => line.replace(/^\d+\.\s*/, '').trim())

  // If parsing produced nothing (unexpected format), return raw lines
  return parsed.length > 0 ? parsed : text.split('\n').filter(Boolean)
}

// ── Main loop ─────────────────────────────────────────────────────────────────
let translated = 0
let failed = 0

for (const exercise of toTranslate) {
  try {
    process.stdout.write(`  [${exercise.id}] ${exercise.name.slice(0, 40).padEnd(40)} … `)
    const steps = await translateSteps(exercise)
    cache[exercise.id] = steps
    translated++
    console.log(`OK (${steps.length} steps)`)
  } catch (err) {
    failed++
    console.error(`FAILED: ${err instanceof Error ? err.message : String(err)}`)
  }
}

// ── Write cache ───────────────────────────────────────────────────────────────
await mkdir(new URL('data/', root), { recursive: true })
await writeFile(cachePath, JSON.stringify(cache, null, 2))

console.log(
  `\n[translate] Done. translated=${translated} failed=${failed} ` +
  `total_cached=${Object.keys(cache).length} → ${cachePath.pathname}`
)
