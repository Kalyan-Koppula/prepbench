// Gamification rules: XP per event, what counts toward the daily goal, levels
// and streaks. Pure and dependency-free so the server (which awards XP from the
// events table) and the tests share exactly one definition.

export type EventType = 'solve' | 'review' | 'reveal' | 'cards' | 'mock' | 'read'

export const EVENT_TYPES: readonly EventType[] = ['solve', 'review', 'reveal', 'cards', 'mock', 'read']

export type Difficulty = 'Easy' | 'Medium' | 'Hard'
export type Rating = 'help' | 'struggled' | 'clean'

export interface ClientEvent {
  id: string
  type: EventType
  at: number
  day: string // local YYYY-MM-DD
  itemKey?: string
  difficulty?: Difficulty
  rating?: Rating
  onTime?: boolean
  count?: number
  score?: number
}

// What the server knows about the item before this event.
export interface XpHistory {
  solvedBefore: boolean
  revealedBefore: boolean
  // A solve or review of this item already exists on the event's day.
  solvedToday: boolean
  // A read of this article already exists (any day). Only used for `read`.
  readBefore?: boolean
}

export const DIFFICULTY_XP: Record<Difficulty, number> = { Easy: 10, Medium: 20, Hard: 35 }
export const DEFAULT_SOLVE_XP = 15
export const CLEAN_BONUS = 1.5
export const REVIEW_ON_TIME_XP = 10
export const REVIEW_DIFFICULTY_BONUS: Record<Difficulty, number> = { Easy: 0, Medium: 5, Hard: 10 }
export const REVIEW_LATE_XP = 5
export const CARDS_XP_CAP = 40
export const CARDS_GOAL_MIN = 10
export const MOCK_BASE_XP = 50
export const READ_XP = 5
export const LEVEL_STEP = 50
export const MAX_FREEZES = 2
export const FREEZE_EVERY = 7
export const DEFAULT_DAILY_GOAL = 3

export function xpFor(e: ClientEvent, history: XpHistory): number {
  switch (e.type) {
    case 'solve': {
      // One award per item per day, and only the first ever solve earns base XP.
      if (history.solvedToday || history.solvedBefore) return 0
      let xp = e.difficulty ? DIFFICULTY_XP[e.difficulty] : DEFAULT_SOLVE_XP
      if (e.rating === 'clean') xp *= CLEAN_BONUS
      if (history.revealedBefore) xp /= 2
      return Math.round(xp)
    }
    case 'review': {
      if (history.solvedToday) return 0
      let xp = e.onTime ? REVIEW_ON_TIME_XP + (e.difficulty ? REVIEW_DIFFICULTY_BONUS[e.difficulty] : 0) : REVIEW_LATE_XP
      if (e.rating === 'help') xp /= 2
      return Math.round(xp)
    }
    case 'cards':
      return Math.min(CARDS_XP_CAP, Math.max(0, Math.floor(e.count ?? 0)))
    case 'mock':
      return MOCK_BASE_XP + Math.round(clamp(e.score ?? 0, 0, 100) / 2)
    case 'read':
      return history.readBefore ? 0 : READ_XP
    case 'reveal':
    default:
      return 0
  }
}

export function countsTowardGoal(e: Pick<ClientEvent, 'type' | 'count'>): number {
  switch (e.type) {
    case 'solve':
    case 'review':
    case 'mock':
      return 1
    case 'cards':
      return (e.count ?? 0) >= CARDS_GOAL_MIN ? 1 : 0
    default:
      return 0
  }
}

export interface DayEvent {
  day: string
  type: EventType
  itemKey?: string | null
  count?: number | null
  xp: number
}

// Per-day XP and goal items. A solve or review of the same item counts once per
// day, so repeating one problem can't fill the goal.
export function summarizeDays(events: DayEvent[]): Record<string, { xp: number; items: number }> {
  const out: Record<string, { xp: number; items: number }> = {}
  const seen = new Set<string>()
  for (const e of events) {
    const d = (out[e.day] ??= { xp: 0, items: 0 })
    d.xp += e.xp
    let items = countsTowardGoal({ type: e.type, count: e.count ?? undefined })
    if (items && (e.type === 'solve' || e.type === 'review') && e.itemKey) {
      const k = `${e.day}\u0000${e.itemKey}`
      if (seen.has(k)) items = 0
      else seen.add(k)
    }
    d.items += items
  }
  return out
}

export function levelFor(totalXp: number): { level: number; current: number; next: number } {
  const xp = Math.max(0, totalXp)
  const level = Math.floor(Math.sqrt(xp / LEVEL_STEP)) + 1
  return { level, current: LEVEL_STEP * (level - 1) ** 2, next: LEVEL_STEP * level ** 2 }
}

// Plain calendar arithmetic on YYYY-MM-DD; days are already local, UTC is only
// used as a timezone-free calendar.
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

export interface Streak {
  current: number
  best: number
  freezes: number
  frozenDays: string[]
  todayMet: boolean
}

// Walks the calendar forward from the first counted day so freezes are earned
// before they can be spent. A streak's length is its counted days; a frozen day
// bridges a single miss without adding to it. Two missed days in a row, or a
// miss with no freeze held, break the streak and drop any held freezes. Today
// only joins once it meets the goal; an unmet today is not a miss yet.
// `frozenDays` lists the days bridged in the current streak.
export function computeStreak(days: Record<string, { items: number }>, goal: number, today: string): Streak {
  const g = Math.max(1, goal)
  const met = (d: string) => (days[d]?.items ?? 0) >= g
  const todayMet = met(today)
  const end = todayMet ? today : addDays(today, -1)
  const counted = Object.keys(days)
    .filter((d) => d <= end && met(d))
    .sort()
  let run = 0
  let best = 0
  let freezes = 0
  let frozenDays: string[] = []
  if (counted.length) {
    for (let d = counted[0]; d <= end; d = addDays(d, 1)) {
      if (met(d)) {
        run++
        best = Math.max(best, run)
        if (run % FREEZE_EVERY === 0) freezes = Math.min(MAX_FREEZES, freezes + 1)
        continue
      }
      if (run === 0) continue
      const next = addDays(d, 1)
      const nextMissed = next <= end && !met(next)
      if (freezes > 0 && !nextMissed) {
        freezes--
        frozenDays.push(d)
      } else {
        run = 0
        freezes = 0
        frozenDays = []
      }
    }
  }
  return { current: run, best, freezes, frozenDays, todayMet }
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n))
}
