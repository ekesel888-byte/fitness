import { writeFile, mkdir } from 'node:fs/promises'
// NOTE: do NOT name this `URL` — it shadows the global URL constructor used below.
const DATASET_URL = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/data/exercises.json'
const OUT = new URL('../../raw-cache/exercises.json', import.meta.url)

const res = await fetch(DATASET_URL)
if (!res.ok) throw new Error(`fetch failed: ${res.status}`)
const json = await res.json()
await mkdir(new URL('../../raw-cache/', import.meta.url), { recursive: true })
await writeFile(OUT, JSON.stringify(json, null, 2))
console.log(`Saved ${Array.isArray(json) ? json.length : '?'} exercises`)
console.log('Sample record keys:', Object.keys(json[0] ?? {}))
console.log('Sample record:', JSON.stringify(json[0], null, 2))
