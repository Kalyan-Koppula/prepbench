import { useSyncExternalStore } from 'react'
import { queueDelete, queuePush, registerStore } from '../lib/sync'

// Per-problem practice record, persisted in localStorage. Review scheduling is
// a small fixed-ladder spaced repetition: each clean solve moves a problem up
// a rung (longer gap); needing help drops it back to the bottom.

export type Lang = 'js' | 'ts'
export type Rating = 'help' | 'struggled' | 'clean'

export interface ProblemRecord {
  status: 'attempted' | 'solved'
  code: Partial<Record<Lang, string>>
  lang?: Lang
  notes?: string
  attempts: number // submissions
  firstSolvedAt?: number
  lastSolvedAt?: number
  lastActivityAt: number
  revealed?: boolean // editorial opened before the first solve
  hintsUsed?: number
  rung?: number // index into REVIEW_LADDER
  dueAt?: number // next review time, ms
  history?: { at: number; rating: Rating; ms?: number }[]
}

const KEY = 'prepbench-dsa'
const DAY = 86_400_000
export const REVIEW_LADDER = [1, 3, 7, 16, 35, 90] // days

type Store = Record<string, ProblemRecord>

let cache: Store | null = null
const listeners = new Set<() => void>()
const EMPTY: Store = {}

function read(): Store {
  if (cache) return cache
  if (typeof localStorage === 'undefined') return EMPTY
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store
  } catch {
    cache = {}
  }
  return cache
}

function write(next: Store) {
  cache = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked; state still lives in memory for this session.
  }
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      cache = null
      listeners.forEach((l) => l())
    }
  })
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useDsaProgress(): Store {
  return useSyncExternalStore(subscribe, read, () => EMPTY)
}

registerStore({
  kind: 'dsa',
  snapshot: () => read(),
  applyRemote(rows) {
    write({ ...read(), ...(rows as Store) })
  },
  clear() {
    write({})
  },
})

export function getRecord(slug: string): ProblemRecord | undefined {
  return read()[slug]
}

function update(slug: string, fn: (r: ProblemRecord) => ProblemRecord) {
  const all = read()
  const base: ProblemRecord = all[slug] ?? { status: 'attempted', code: {}, attempts: 0, lastActivityAt: Date.now() }
  const next = fn(base)
  write({ ...all, [slug]: next })
  queuePush('dsa', slug, next, next.lastActivityAt)
}

export function saveCode(slug: string, lang: Lang, code: string) {
  update(slug, (r) => ({ ...r, lang, code: { ...r.code, [lang]: code }, lastActivityAt: Date.now() }))
}

export function saveNotes(slug: string, notes: string) {
  update(slug, (r) => ({ ...r, notes, lastActivityAt: Date.now() }))
}

export function recordSubmit(slug: string, accepted: boolean) {
  update(slug, (r) => {
    const now = Date.now()
    return {
      ...r,
      attempts: r.attempts + 1,
      status: accepted || r.status === 'solved' ? 'solved' : 'attempted',
      firstSolvedAt: accepted ? (r.firstSolvedAt ?? now) : r.firstSolvedAt,
      lastSolvedAt: accepted ? now : r.lastSolvedAt,
      lastActivityAt: now,
    }
  })
}

export function markRevealed(slug: string) {
  update(slug, (r) => (r.status === 'solved' ? r : { ...r, revealed: true }))
}

export function markHint(slug: string, count: number) {
  update(slug, (r) => ({ ...r, hintsUsed: Math.max(r.hintsUsed ?? 0, count) }))
}

// Called after an accepted submission with how it felt.
export function rateSolve(slug: string, rating: Rating, ms?: number) {
  update(slug, (r) => {
    const prev = r.rung ?? -1
    const top = REVIEW_LADDER.length - 1
    // First solve: 1, 3 or 7 days out. Later: back to 1 day, same gap, or the next rung.
    const rung =
      prev === -1
        ? { help: 0, struggled: 1, clean: 2 }[rating]
        : { help: 0, struggled: prev, clean: Math.min(prev + 1, top) }[rating]
    return {
      ...r,
      rung,
      dueAt: Date.now() + REVIEW_LADDER[rung] * DAY,
      history: [...(r.history ?? []), { at: Date.now(), rating, ms }].slice(-20),
    }
  })
}

export function isDue(r: ProblemRecord | undefined, now = Date.now()) {
  return !!r?.dueAt && r.dueAt <= now
}

export function exportProgress(): string {
  return JSON.stringify({ version: 1, dsa: read() }, null, 2)
}

export function importProgress(json: string) {
  const data = JSON.parse(json)
  if (!data || typeof data !== 'object' || typeof data.dsa !== 'object') throw new Error('Not a PrepBench export')
  const merged = { ...read(), ...(data.dsa as Store) }
  write(merged)
  for (const [slug, r] of Object.entries(data.dsa as Store)) queuePush('dsa', slug, r)
}

export function resetProblem(slug: string) {
  const all = { ...read() }
  delete all[slug]
  write(all)
  queueDelete('dsa', slug)
}
