// Gamification server functions. The browser only reports what happened
// (`events`); XP is computed here from the user's stored history so it agrees
// across devices and can't be replayed locally. Rules live in src/lib/xp.ts.
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'
import { authed, HttpError } from './fns'
import {
  addDays,
  computeStreak,
  DEFAULT_DAILY_GOAL,
  EVENT_TYPES,
  levelFor,
  xpFor,
  type ClientEvent,
  type Difficulty,
  type EventType,
  type Rating,
  type Streak,
} from '../lib/xp'

export type { ClientEvent, EventType } from '../lib/xp'

const MAX_EVENTS = 200
// D1 allows 100 bound parameters per statement.
const IN_CHUNK = 90
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 86_400_000
const HEATMAP_DAYS = 371
const TYPES = new Set<string>(EVENT_TYPES)
const DIFFICULTIES = new Set<string>(['Easy', 'Medium', 'Hard'])
const RATINGS = new Set<string>(['help', 'struggled', 'clean'])
// Item-scoped types: XP depends on the item's history, so a key is required.
const NEEDS_ITEM = new Set<EventType>(['solve', 'review', 'reveal', 'read'])
const HISTORY_TYPES = "('solve', 'review', 'reveal', 'read')"

const isDay = (d: unknown): d is string => typeof d === 'string' && DAY_RE.test(d) && addDays(d, 0) === d
const dayMs = (d: string) => Date.parse(`${d}T00:00:00Z`)

function optInt(v: unknown, lo: number, hi: number): number | undefined | null {
  if (v === undefined || v === null) return undefined
  const n = Number(v)
  if (!Number.isFinite(n)) return null
  return Math.round(Math.min(hi, Math.max(lo, n)))
}

// Returns null for an event that can't be stored. Bad events are dropped
// rather than failing the batch, so one malformed event can't wedge the
// client's queue.
function cleanEvent(raw: unknown, now: number): ClientEvent | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id || r.id.length > 64) return null
  if (typeof r.type !== 'string' || !TYPES.has(r.type)) return null
  const type = r.type as EventType
  const at = Number(r.at)
  if (!Number.isFinite(at) || at < Date.UTC(2024, 0, 1) || at > now + 2 * DAY_MS) return null
  // The local day must be within a timezone's reach of the timestamp.
  if (!isDay(r.day) || Math.abs(dayMs(r.day) - dayMs(new Date(at).toISOString().slice(0, 10))) > 2 * DAY_MS) return null
  let itemKey: string | undefined
  if (r.itemKey !== undefined && r.itemKey !== null) {
    if (typeof r.itemKey !== 'string' || !r.itemKey || r.itemKey.length > 200) return null
    itemKey = r.itemKey
  }
  if (NEEDS_ITEM.has(type) && !itemKey) return null
  const count = optInt(r.count, 0, 10_000)
  const score = optInt(r.score, 0, 100)
  if (count === null || score === null) return null
  return {
    id: r.id,
    type,
    at: Math.round(at),
    day: r.day,
    itemKey,
    difficulty: typeof r.difficulty === 'string' && DIFFICULTIES.has(r.difficulty) ? (r.difficulty as Difficulty) : undefined,
    rating: typeof r.rating === 'string' && RATINGS.has(r.rating) ? (r.rating as Rating) : undefined,
    onTime: typeof r.onTime === 'boolean' ? r.onTime : undefined,
    count,
    score: type === 'mock' ? (score ?? 0) : score,
  }
}

function chunks<T>(xs: T[], n = IN_CHUNK): T[][] {
  const out: T[][] = []
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n))
  return out
}

const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(', ')

// ---------- Log events ----------

interface ItemHistory {
  solved: boolean
  revealed: boolean
  read: boolean
  // Days with a solve or review of the item.
  days: Set<string>
}

export type Awarded = { id: string; xp: number }

export function cleanEvents(raw: unknown): ClientEvent[] {
  if (!Array.isArray(raw) || raw.length > MAX_EVENTS) throw new HttpError(400, 'Bad request')
  const now = Date.now()
  return raw.map((e) => cleanEvent(e, now)).filter((e): e is ClientEvent => e !== null)
}

// Helpers take the database rather than using `env`, so this module stays
// importable by the client bundle (which keeps only the server function stubs).
// Reads what the server already knows about these events and their items,
// prices each new event, and returns the inserts to run (in one batch with
// whatever else the caller writes). The events_rollup trigger
// (migrations/0004_stats_rollup.sql) keeps user_days in step with each insert.
export async function eventStatements(db: D1Database, userId: string, events: ClientEvent[]): Promise<{ statements: D1PreparedStatement[]; awarded: Awarded[] }> {
  if (!events.length) return { statements: [], awarded: [] }

  const ids = [...new Set(events.map((e) => e.id))]
  const keys = [...new Set(events.map((e) => e.itemKey).filter((k): k is string => !!k))]
  const lookups = [
    ...chunks(ids).map((c) => db.prepare(`SELECT id FROM events WHERE id IN (${placeholders(c.length)})`).bind(...c)),
    ...chunks(keys).map((c) =>
      db.prepare(
        `SELECT item_key, type, day FROM events WHERE user_id = ? AND item_key IN (${placeholders(c.length)}) AND type IN ${HISTORY_TYPES}`,
      ).bind(userId, ...c),
    ),
  ]
  const results = await db.batch<Record<string, unknown>>(lookups)
  const idChunks = chunks(ids).length
  const known = new Set<string>()
  const history = new Map<string, ItemHistory>()
  const hist = (key: string) => {
    let h = history.get(key)
    if (!h) history.set(key, (h = { solved: false, revealed: false, read: false, days: new Set() }))
    return h
  }
  const record = (type: EventType, key: string, day: string) => {
    const h = hist(key)
    if (type === 'solve') h.solved = true
    if (type === 'reveal') h.revealed = true
    if (type === 'read') h.read = true
    if (type === 'solve' || type === 'review') h.days.add(day)
  }
  results.forEach((res, i) => {
    for (const row of res.results) {
      if (i < idChunks) known.add(row.id as string)
      else record(row.type as EventType, row.item_key as string, row.day as string)
    }
  })

  // In order, so earlier events in this batch shape the history of later ones.
  const insert = db.prepare(
    `INSERT OR IGNORE INTO events (id, user_id, at, day, type, item_key, difficulty, rating, on_time, count, score, xp)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const inserts: D1PreparedStatement[] = []
  const awarded: Awarded[] = []
  for (const e of events) {
    if (known.has(e.id)) continue
    known.add(e.id)
    const h = e.itemKey ? hist(e.itemKey) : undefined
    const xp = xpFor(e, {
      solvedBefore: h?.solved ?? false,
      revealedBefore: h?.revealed ?? false,
      solvedToday: h?.days.has(e.day) ?? false,
      readBefore: h?.read ?? false,
    })
    if (e.itemKey) record(e.type, e.itemKey, e.day)
    inserts.push(
      insert.bind(
        e.id,
        userId,
        e.at,
        e.day,
        e.type,
        e.itemKey ?? null,
        e.difficulty ?? null,
        e.rating ?? null,
        e.onTime === undefined ? null : e.onTime ? 1 : 0,
        e.count ?? null,
        e.score ?? null,
        xp,
      ),
    )
    awarded.push({ id: e.id, xp })
  }
  return { statements: inserts, awarded }
}

// Superseded by sendOutbox (src/server/outbox.ts); kept so tabs still running
// the previous build can flush their queues. Remove after a release or two.
export const logEvents = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator((d: { events: ClientEvent[] }) => ({ events: cleanEvents(d?.events) }))
  .handler(async ({ data, context }): Promise<{ ok: true; awarded: Awarded[] }> => {
    const { statements, awarded } = await eventStatements(env.DB, context.user.id, data.events)
    if (statements.length) await env.DB.batch(statements)
    return { ok: true, awarded }
  })

// ---------- Stats ----------

export interface Stats {
  xp: number
  level: { level: number; current: number; next: number }
  goal: number
  today: { xp: number; items: number; goalMet: boolean }
  days: Record<string, { xp: number; items: number }> // last 371 days, only days with activity
  streak: Streak
  week: {
    type: EventType
    itemKey: string | null
    difficulty: string | null
    rating: string | null
    onTime: boolean | null
    count: number | null
    score: number | null
    day: string
  }[] // events with day >= weekStart
  mocks: { day: string; score: number; itemKey: string | null }[] // all mock events, newest first, max 50
  solvedKeys: string[] // distinct item keys with a solve event (for badges)
}

export interface StatsQuery {
  today: string
  weekStart: string
}

export function cleanStatsQuery(d: unknown): StatsQuery {
  const q = d as Partial<StatsQuery> | null
  if (!q || !isDay(q.today) || !isDay(q.weekStart)) throw new HttpError(400, 'Bad request')
  return { today: q.today, weekStart: q.weekStart }
}

// Five reads, all bounded: per-day totals come from the user_days rollup (one
// row per active day) instead of the whole event history.
export function statsStatements(db: D1Database, userId: string, q: StatsQuery): D1PreparedStatement[] {
  return [
    db.prepare('SELECT daily_goal FROM user_settings WHERE user_id = ?').bind(userId),
    db.prepare('SELECT day, xp, items FROM user_days WHERE user_id = ?').bind(userId),
    db.prepare(
      'SELECT type, item_key, difficulty, rating, on_time, count, score, day FROM events WHERE user_id = ? AND day >= ? ORDER BY at',
    ).bind(userId, q.weekStart),
    db.prepare("SELECT day, score, item_key FROM events WHERE user_id = ? AND type = 'mock' ORDER BY at DESC LIMIT 50").bind(userId),
    db.prepare("SELECT DISTINCT item_key FROM events WHERE user_id = ? AND type = 'solve' AND item_key IS NOT NULL").bind(userId),
  ]
}

export function buildStats(results: D1Result<Record<string, unknown>>[], q: StatsQuery): Stats {
  const [settings, dayRows, week, mocks, solved] = results
  const goal = (settings.results[0]?.daily_goal as number | undefined) ?? DEFAULT_DAILY_GOAL
  const allDays: Stats['days'] = {}
  for (const r of dayRows.results) allDays[r.day as string] = { xp: r.xp as number, items: r.items as number }
  let xp = 0
  const days: Stats['days'] = {}
  const from = addDays(q.today, -(HEATMAP_DAYS - 1))
  for (const [day, d] of Object.entries(allDays)) {
    xp += d.xp
    if (day >= from) days[day] = d
  }
  const todayTotals = allDays[q.today] ?? { xp: 0, items: 0 }

  return {
    xp,
    level: levelFor(xp),
    goal,
    today: { ...todayTotals, goalMet: todayTotals.items >= goal },
    days,
    streak: computeStreak(allDays, goal, q.today),
    week: week.results.map((r) => ({
      type: r.type as EventType,
      itemKey: (r.item_key as string | null) ?? null,
      difficulty: (r.difficulty as string | null) ?? null,
      rating: (r.rating as string | null) ?? null,
      onTime: r.on_time === null || r.on_time === undefined ? null : !!r.on_time,
      count: (r.count as number | null) ?? null,
      score: (r.score as number | null) ?? null,
      day: r.day as string,
    })),
    mocks: mocks.results.map((r) => ({ day: r.day as string, score: (r.score as number | null) ?? 0, itemKey: (r.item_key as string | null) ?? null })),
    solvedKeys: solved.results.map((r) => r.item_key as string),
  }
}

export const getStats = createServerFn({ method: 'GET' })
  .middleware([authed])
  .validator((d: StatsQuery) => cleanStatsQuery(d))
  .handler(async ({ data, context }): Promise<Stats> => buildStats(await env.DB.batch<Record<string, unknown>>(statsStatements(env.DB, context.user.id, data)), data))

// ---------- Settings ----------

export const setDailyGoal = createServerFn({ method: 'POST' })
  .middleware([authed])
  .validator((d: { goal: number }) => {
    const goal = Number(d?.goal)
    if (!Number.isInteger(goal) || goal < 1 || goal > 20) throw new HttpError(400, 'Daily goal must be 1 to 20')
    return { goal }
  })
  .handler(async ({ data, context }): Promise<{ ok: true; goal: number }> => {
    await env.DB.prepare(
      'INSERT INTO user_settings (user_id, daily_goal) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET daily_goal = excluded.daily_goal',
    )
      .bind(context.user.id, data.goal)
      .run()
    return { ok: true, goal: data.goal }
  })
