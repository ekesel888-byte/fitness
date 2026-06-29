import { db } from '../../db/db.ts'
import type { Workout, SetLog, Setting } from '../../db/db.ts'

// ─── Pure merge logic ─────────────────────────────────────────────────────────

export interface MergeResult<T> {
  merged: T[]
  added: number
  updated: number
}

/**
 * Merge incoming rows into local rows by `id`.
 * - local-only rows are always preserved
 * - incoming row with matching id → overwrites local (counted as `updated`)
 * - incoming row with new id → appended (counted as `added`)
 * Pure function — no side effects.
 */
export function mergeImport<T extends { id?: unknown }>(
  local: T[],
  incoming: T[]
): MergeResult<T> {
  const map = new Map<unknown, T>()
  for (const row of local) {
    map.set(row.id, row)
  }

  let added = 0
  let updated = 0

  for (const row of incoming) {
    if (map.has(row.id)) {
      updated++
    } else {
      added++
    }
    map.set(row.id, row)
  }

  return { merged: Array.from(map.values()), added, updated }
}

// ─── Backup format ────────────────────────────────────────────────────────────

interface BackupJson {
  version: 1
  exportedAt: string
  workouts: Workout[]
  setLogs: SetLog[]
  settings: Setting[]
}

// ─── Export ───────────────────────────────────────────────────────────────────

export async function exportAll(): Promise<Blob> {
  const [workouts, setLogs, settings] = await Promise.all([
    db.workouts.toArray(),
    db.setLogs.toArray(),
    db.settings.toArray(),
  ])
  const payload: BackupJson = {
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts,
    setLogs,
    settings,
  }
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
}

// ─── Preview (dry-run) ────────────────────────────────────────────────────────

export interface ImportPreview {
  workouts: { added: number; updated: number }
  setLogs: { added: number; updated: number }
}

function parseBackup(raw: string): BackupJson {
  const json = JSON.parse(raw) as BackupJson
  if (!json.version || !Array.isArray(json.workouts) || !Array.isArray(json.setLogs)) {
    throw new Error('Неверный формат файла резервной копии')
  }
  return json
}

export async function previewImport(raw: string): Promise<ImportPreview> {
  const json = parseBackup(raw)
  const [localWorkouts, localSetLogs] = await Promise.all([
    db.workouts.toArray(),
    db.setLogs.toArray(),
  ])
  const { added: wAdded, updated: wUpdated } = mergeImport(localWorkouts, json.workouts)
  const { added: sAdded, updated: sUpdated } = mergeImport(localSetLogs, json.setLogs)
  return {
    workouts: { added: wAdded, updated: wUpdated },
    setLogs: { added: sAdded, updated: sUpdated },
  }
}

// ─── Apply (write) ────────────────────────────────────────────────────────────

export async function applyImport(raw: string): Promise<ImportPreview> {
  const json = parseBackup(raw)
  const [localWorkouts, localSetLogs, localSettings] = await Promise.all([
    db.workouts.toArray(),
    db.setLogs.toArray(),
    db.settings.toArray(),
  ])

  const { merged: mergedWorkouts, added: wAdded, updated: wUpdated } = mergeImport(localWorkouts, json.workouts)
  const { merged: mergedSetLogs, added: sAdded, updated: sUpdated } = mergeImport(localSetLogs, json.setLogs)

  // Settings use `key` (string) as primary key — merge by key map
  const settingsMap = new Map<string, Setting>()
  for (const s of localSettings) settingsMap.set(s.key, s)
  for (const s of json.settings) settingsMap.set(s.key, s)
  const mergedSettings = Array.from(settingsMap.values())

  // bulkPut merges by primary key — never clears existing data
  await db.transaction('rw', db.workouts, db.setLogs, db.settings, async () => {
    await db.workouts.bulkPut(mergedWorkouts)
    await db.setLogs.bulkPut(mergedSetLogs)
    await db.settings.bulkPut(mergedSettings)
  })

  return {
    workouts: { added: wAdded, updated: wUpdated },
    setLogs: { added: sAdded, updated: sUpdated },
  }
}
