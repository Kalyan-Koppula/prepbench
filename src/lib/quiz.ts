import { useSyncExternalStore } from 'react'
import { queuePush, registerStore } from './sync'

// Flashcard review state. Same idea as problem reviews, shorter ladder:
// "again" restarts, "hard" repeats the gap, "good" climbs a rung.
export type CardRating = 'again' | 'hard' | 'good'

export interface CardRecord {
  deck: string
  rung: number
  dueAt: number
  seen: number
  lastRating?: CardRating
  lastAt: number
}

export const CARD_LADDER = [1, 3, 7, 14, 30, 60] // days
const AGAIN_DELAY = 10 * 60_000 // minutes, so it comes back within the session
const DAY = 86_400_000
const KEY = 'prepbench-quiz'

type Store = Record<string, CardRecord>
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

registerStore({
  kind: 'quiz',
  snapshot: () => read(),
  applyRemote: (rows) => write({ ...read(), ...(rows as Store) }),
  clear: () => write({}),
})

export function useQuizProgress(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    () => EMPTY,
  )
}

export function getCard(id: string): CardRecord | undefined {
  return read()[id]
}

export function rateCard(deck: string, id: string, rating: CardRating) {
  const prev = read()[id]
  const rung = rating === 'again' ? 0 : rating === 'hard' ? Math.max(0, prev?.rung ?? 0) : Math.min((prev?.rung ?? -1) + 1, CARD_LADDER.length - 1)
  const now = Date.now()
  const record: CardRecord = {
    deck,
    rung,
    dueAt: rating === 'again' ? now + AGAIN_DELAY : now + CARD_LADDER[rung] * DAY,
    seen: (prev?.seen ?? 0) + 1,
    lastRating: rating,
    lastAt: now,
  }
  write({ ...read(), [id]: record })
  queuePush('quiz', id, record, now)
}

export function dueCards(store: Store, now = Date.now()) {
  return Object.entries(store).filter(([, r]) => r.dueAt <= now)
}

// A card is "learned" once it has climbed past the first week.
export const isLearned = (r: CardRecord | undefined) => !!r && r.rung >= 2
