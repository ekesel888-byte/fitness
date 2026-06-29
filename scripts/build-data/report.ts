import { writeFile } from 'node:fs/promises'
import type { AnnotatedExercise, Override, Exercise, Tier } from './types.ts'
import { stopBypasses } from './overrides.ts'

export async function renderReport(
  annotated: AnnotatedExercise[],
  overrides: Override[],
  classifyFn: (e: Exercise) => { tier: Tier },
  outUrl: URL,
): Promise<void> {
  const by = (t: Tier) => annotated.filter(a => a.safety.tier === t)
  const failSafe = annotated.filter(a => a.safety.confidence === 'fail-safe-default')
  const bypasses = stopBypasses(overrides, id => classifyFn(annotated.find(a => a.id === id)!).tier)

  const lines: string[] = []
  lines.push('# Safety Review Report', '')
  lines.push(`STOP: ${by('STOP').length} | CAUTION: ${by('CAUTION').length} | FREE: ${by('FREE').length}`, '')
  if (bypasses.length) {
    lines.push('## ⚠️ STOP-bypass overrides (проверь особенно внимательно)', '')
    bypasses.forEach(id => lines.push(`- ${id}`))
    lines.push('')
  }
  const section = (title: string, items: AnnotatedExercise[]) => {
    lines.push(`## ${title} (${items.length})`, '')
    items.forEach(a => lines.push(`- **${a.name}** — ${a.safety.reason}`))
    lines.push('')
  }
  section('🔴 STOP', by('STOP'))
  section('🟡 CAUTION (matched)', by('CAUTION').filter(a => a.safety.confidence === 'matched'))
  section('🟡 CAUTION — fail-safe default (длинный хвост, вычитать)', failSafe)
  section('🟡 CAUTION (override)', by('CAUTION').filter(a => a.safety.confidence === 'override'))
  section('🟢 FREE (allow-check)', by('FREE'))
  await writeFile(outUrl, lines.join('\n'))
}
