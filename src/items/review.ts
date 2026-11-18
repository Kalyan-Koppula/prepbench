// Spaced review for every gradable item, keyed by item key. Replaces the
// DSA-only ladder: existing DSA review state is migrated on first load.
import { useSyncExternalStore } from 'react'
import { queuePush, registerStore } from '../lib/sync'

export type Rating = 'help' | 'struggled' | 'clean'

export interface ReviewRecord {
  rung: number // index into LADDER
  dueAt: number
  reviews: number // completed reviews (ratings given while due)
  onTime: number // reviews done within ON_TIME_MS of being due
  lastRating?: Rating
  lastAt: number
  revealed?: boolean // solution opened before the first solve
}

export const LADDER = [1, 3, 7, 16, 35, 90] // days
export const MASTERED_RUNG = 3
const DAY = 86_400_000
const ON_TIME_MS = 2 * DAY
const KEY = 'prepbench-review'
const MIGRATED = 'prepbench-review-migrated'

type Store = Record<string, ReviewRecord>
const EMPTY: Store = {}
let cache: Store | null = null
const listeners = new Set<() => void>()

function read(): Store {
  if (cache) return cache
  if (typeof localStorage === 'undefined') return EMPTY
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store
  } catch {
    cache = {}
  }
  migrateDsa()
  return cache!
}

function write(next: Store) {
  cache = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // in-memory only
  }
  listeners.forEach((l) => l())
}

// One-time copy of the old per-problem DSA ladder into this store.
function migrateDsa() {
  try {
    if (localStorage.getItem(MIGRATED)) return
    const dsa = JSON.parse(localStorage.getItem('prepbench-dsa') ?? '{}') as Record<string, { rung?: number; dueAt?: number; history?: { at: number; rating: Rating }[]; revealed?: boolean }>
    const next = { ...cache }
    for (const [slug, r] of Object.entries(dsa)) {
      const key = `dsa:${slug}`
      if (next[key] || r.rung === undefined || !r.dueAt) continue
      const history = r.history ?? []
      next[key] = { rung: r.rung, dueAt: r.dueAt, reviews: Math.max(0, history.length - 1), onTime: Math.max(0, history.length - 1), lastRating: history.at(-1)?.rating, lastAt: history.at(-1)?.at ?? Date.now(), revealed: r.revealed }
      queuePush('review', key, next[key])
    }
    cache = next
    localStorage.setItem(KEY, JSON.stringify(next))
    localStorage.setItem(MIGRATED, '1')
  } catch {
    // Migration retries next load.
  }
}

registerStore({
  kind: 'review',
  snapshot: () => read(),
  applyRemote: (rows) => write({ ...read(), ...(rows as Store) }),
  clear: () => write({}),
})

export function useReviews(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    () => EMPTY,
  )
}

export const getReview = (key: string): ReviewRecord | undefined => read()[key]
export const isDue = (r: ReviewRecord | undefined, now = Date.now()) => !!r && r.dueAt <= now
export const isMastered = (r: ReviewRecord | undefined) => !!r && r.rung >= MASTERED_RUNG

function nextRung(prev: ReviewRecord | undefined, rating: Rating) {
  if (!prev) return { help: 0, struggled: 1, clean: 2 }[rating]
  return { help: 0, struggled: prev.rung, clean: Math.min(prev.rung + 1, LADDER.length - 1) }[rating]
}

// A reveal-only record (solution opened, never solved) rates like a first solve.
const isFresh = (prev: ReviewRecord | undefined) => !prev || (!!prev.revealed && prev.reviews === 0 && prev.lastRating === undefined)

export function previewDays(key: string, rating: Rating) {
  const prev = read()[key]
  return LADDER[nextRung(isFresh(prev) ? undefined : prev, rating)]
}

export interface RateOutcome {
  days: number
  wasDue: boolean
  onTime: boolean
  first: boolean
}

export function rateItem(key: string, rating: Rating): RateOutcome {
  const now = Date.now()
  const prev = read()[key]
  const fresh = isFresh(prev)
  const wasDue = !fresh && isDue(prev, now)
  const onTime = wasDue && now - prev!.dueAt <= ON_TIME_MS
  const rung = nextRung(fresh ? undefined : prev, rating)
  const record: ReviewRecord = {
    rung,
    dueAt: now + LADDER[rung] * DAY,
    reviews: (prev?.reviews ?? 0) + (wasDue ? 1 : 0),
    onTime: (prev?.onTime ?? 0) + (onTime ? 1 : 0),
    lastRating: rating,
    lastAt: now,
    revealed: prev?.revealed,
  }
  write({ ...read(), [key]: record })
  queuePush('review', key, record, now)
  return { days: LADDER[rung], wasDue, onTime, first: fresh }
}

// Opening a solution before solving brings the item back tomorrow.
export function revealItem(key: string, solved: boolean) {
  const prev = read()[key]
  if (solved || prev?.revealed) return
  const now = Date.now()
  const record: ReviewRecord = prev ? { ...prev, revealed: true, rung: 0, dueAt: Math.min(prev.dueAt, now + DAY) } : { rung: 0, dueAt: now + DAY, reviews: 0, onTime: 0, lastAt: now, revealed: true }
  write({ ...read(), [key]: record })
  queuePush('review', key, record, now)
}
