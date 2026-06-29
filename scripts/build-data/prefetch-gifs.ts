/**
 * prefetch-gifs.ts — idempotent download of FREE-tier exercise gifs.
 *
 * Usage:   npm run data:prefetch
 * Idempotent: already-present files are skipped.
 * Throttled: up to 5 concurrent downloads.
 * Non-fatal: per-file failures are logged and skipped.
 * Limit: PREFETCH_LIMIT env var (default 8) — keeps test runs cheap.
 *        Set PREFETCH_LIMIT=0 to download all FREE gifs at deploy time.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import type { AnnotatedExercise } from './types.ts'

// ── Paths / config ────────────────────────────────────────────────────────────
const root       = new URL('../../', import.meta.url)
const annotated  = new URL('public/data/exercises.annotated.json', root)
const cacheDir   = new URL('public/cache/', root)
const GIF_BASE   = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/'
const CONCURRENCY = 5
const LIMIT = Number(process.env.PREFETCH_LIMIT ?? '8')  // 0 = no limit

// ── Load exercise list ────────────────────────────────────────────────────────
const { exercises }: { exercises: AnnotatedExercise[] } =
  JSON.parse(await readFile(annotated, 'utf8'))

const freeExercises = exercises.filter(
  e => e.safety.tier === 'FREE' && e.gif_url
)

const batch = LIMIT > 0 ? freeExercises.slice(0, LIMIT) : freeExercises

console.log(
  `[prefetch-gifs] FREE exercises total: ${freeExercises.length}. ` +
  `This run: ${batch.length} (PREFETCH_LIMIT=${LIMIT === 0 ? 'none' : LIMIT}).`
)

// Ensure cache dir exists
await mkdir(cacheDir, { recursive: true })

// ── Download helper ────────────────────────────────────────────────────────────
interface DownloadResult {
  id: string
  status: 'downloaded' | 'skipped' | 'failed'
  bytes?: number
  error?: string
}

async function downloadGif(exercise: AnnotatedExercise): Promise<DownloadResult> {
  const destPath = new URL(`${exercise.id}.gif`, cacheDir)

  if (existsSync(destPath)) {
    return { id: exercise.id, status: 'skipped' }
  }

  const url = GIF_BASE + exercise.gif_url!

  try {
    const res = await fetch(url)
    if (!res.ok) {
      return {
        id: exercise.id,
        status: 'failed',
        error: `HTTP ${res.status} for ${url}`,
      }
    }
    const buf = Buffer.from(await res.arrayBuffer())
    await writeFile(destPath, buf)
    return { id: exercise.id, status: 'downloaded', bytes: buf.length }
  } catch (err) {
    return {
      id: exercise.id,
      status: 'failed',
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

// ── Throttled concurrent runner ────────────────────────────────────────────────
async function runThrottled<T>(
  items: T[],
  fn: (item: T) => Promise<DownloadResult>,
  concurrency: number
): Promise<DownloadResult[]> {
  const results: DownloadResult[] = []
  let idx = 0

  async function worker() {
    while (idx < items.length) {
      const i = idx++
      const result = await fn(items[i])
      results.push(result)
      const icon = result.status === 'downloaded' ? '↓' : result.status === 'skipped' ? '·' : '✗'
      const detail =
        result.status === 'downloaded'
          ? `${((result.bytes ?? 0) / 1024).toFixed(1)} KB`
          : result.status === 'failed'
          ? result.error ?? ''
          : ''
      console.log(`  [${result.id}] ${icon} ${result.status}${detail ? ` (${detail})` : ''}`)
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker))
  return results
}

// ── Run ────────────────────────────────────────────────────────────────────────
const results = await runThrottled(batch, downloadGif, CONCURRENCY)

const downloaded = results.filter(r => r.status === 'downloaded')
const skipped    = results.filter(r => r.status === 'skipped')
const failed     = results.filter(r => r.status === 'failed')

const totalBytes = downloaded.reduce((s, r) => s + (r.bytes ?? 0), 0)
const avgBytes   = downloaded.length > 0 ? totalBytes / downloaded.length : 0
const estimatedFullMB = (avgBytes * freeExercises.length) / (1024 * 1024)

console.log('\n── Summary ──────────────────────────────────────────────')
console.log(`  Downloaded : ${downloaded.length}`)
console.log(`  Skipped    : ${skipped.length}`)
console.log(`  Failed     : ${failed.length}`)
if (downloaded.length > 0) {
  console.log(`  Avg size   : ${(avgBytes / 1024).toFixed(1)} KB`)
  console.log(`  Estimated full 462-gif total: ${estimatedFullMB.toFixed(1)} MB`)
}
if (failed.length > 0) {
  console.log('\n  Failed IDs:')
  for (const f of failed) console.log(`    ${f.id}: ${f.error}`)
}
console.log('─────────────────────────────────────────────────────────')
