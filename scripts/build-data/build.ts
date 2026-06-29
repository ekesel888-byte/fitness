import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import type { Exercise, AnnotatedExercise, Override } from './types.ts'
import { classify } from './classify.ts'
import { validateOverrides, applyOverride } from './overrides.ts'
import { renderReport } from './report.ts'

const root = new URL('../../', import.meta.url)
const raw = new URL('raw-cache/exercises.json', root)
const safetyRulesPath = new URL('../.claude/rules/safety-rules.md', root)
const overridesPath = new URL('data/safety-overrides.json', root)
const outDir = new URL('public/data/', root)
const out = new URL('public/data/exercises.annotated.json', root)

const exercises: Exercise[] = JSON.parse(await readFile(raw, 'utf8'))
const ids = new Set(exercises.map(e => e.id))
const { overrides }: { overrides: Override[] } = JSON.parse(await readFile(overridesPath, 'utf8'))

// Memoize auto-tier per id: classify is called O(n) for all exercises + O(overrides) for
// validation + O(n) again for resolveAlt lookups. Pre-computing avoids ~3× redundant work.
const autoTierCache = new Map<string, ReturnType<typeof classify>>()
function classifyMemo(e: Exercise) {
  let v = autoTierCache.get(e.id)
  if (!v) { v = classify(e); autoTierCache.set(e.id, v) }
  return v
}
const autoTierOf = (id: string) => classifyMemo(exercises.find(e => e.id === id)!).tier

validateOverrides(overrides, ids, autoTierOf)  // build fails here on bad overrides
const overrideMap = new Map(overrides.map(o => [o.exerciseId, o]))

// Name index for resolving rule alternativeName -> alternativeId (first non-STOP match)
const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ')
const byName = exercises.map(e => ({ id: e.id, n: norm(e.name) }))
function resolveAlt(name?: string): string | undefined {
  if (!name) return undefined
  const needle = norm(name)
  const hit = byName.find(x => x.n.includes(needle) && autoTierOf(x.id) !== 'STOP')
  return hit?.id
}

const annotated: AnnotatedExercise[] = exercises.map(e => {
  let safety = classifyMemo(e)
  if (safety.alternativeName && !safety.alternativeId) {
    safety = { ...safety, alternativeId: resolveAlt(safety.alternativeName) }
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { alternativeName: _dropped, ...safetyWithoutAltName } = safety
  safety = safetyWithoutAltName
  const o = overrideMap.get(e.id)
  if (o) safety = applyOverride(safety, o)
  return { ...e, safety }
})

const safetySrc = await readFile(safetyRulesPath, 'utf8')
const safetySource = {
  hash: createHash('sha256').update(safetySrc).digest('hex').slice(0, 12),
  date: new Date().toISOString().slice(0, 10),
}

// ── Optional: merge cached RU translations ────────────────────────────────────
const translationsPath = new URL('data/translations.ru.json', root)
let annotatedWithRu: AnnotatedExercise[] = annotated
if (existsSync(translationsPath)) {
  const ruCache: Record<string, string[]> = JSON.parse(await readFile(translationsPath, 'utf8'))
  const ruCount = Object.keys(ruCache).length
  annotatedWithRu = annotated.map(e => {
    const ru = ruCache[e.id]
    return ru ? { ...e, instructions_ru: ru } : e
  })
  console.log(`Merged ${ruCount} RU translations into annotated.json`)
} else {
  console.log('No translations.ru.json found — skipping RU merge (non-fatal)')
}

await mkdir(outDir, { recursive: true })
await writeFile(out, JSON.stringify({ safetySource, exercises: annotatedWithRu }))

const counts = annotated.reduce((m, a) => (m[a.safety.tier]++, m), { STOP: 0, CAUTION: 0, FREE: 0 } as Record<string, number>)
console.log('Tier counts:', counts)
await renderReport(annotated, overrides, classify, new URL('review-report.md', root))
console.log('Wrote annotated.json and review-report.md')
