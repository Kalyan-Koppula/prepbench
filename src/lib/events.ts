// Client side of gamification. `track` appends an event to a localStorage
// queue that is pushed to the server in batches (append-only, so nothing is
// coalesced); the server computes XP. `useStats` shares one cached copy of the
// server's derived stats across components and refreshes it after each push.
import { useEffect, useSyncExternalStore } from 'react'
import { getStats, logEvents, type Stats } from '../server/gamification'
import type { ClientEvent } from './xp'

export type { Stats } from '../server/gamification'
export type { ClientEvent, EventType } from './xp'

const QUEUE_KEY = 'prepbench-events-queue'
const BATCH = 100
const FLUSH_DELAY = 800
const RETRY_DELAY = 15_000
// Mounting several components that use stats shouldn't refetch each time.
const FRESH_MS = 5_000

const isBrowser = typeof window !== 'undefined'
// Fallback when localStorage is unavailable or full.
let memoryQueue: ClientEvent[] = []
let storageOk = true
let timer: ReturnType<typeof setTimeout> | undefined
let flushing = false
// Only approved accounts talk to the server. Pending ones still queue events
// locally, so the work counts once an admin approves them.
let serverEnabled = false

export function setEventsServerEnabled(on: boolean) {
  serverEnabled = on
  if (on) schedule(0)
}

// ---------- Dates ----------

const pad = (n: number) => String(n).padStart(2, '0')

export function localDay(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Monday of the week containing `d`, as a local YYYY-MM-DD.
export function weekStartDay(d = new Date()): string {
  const back = (d.getDay() + 6) % 7
  return localDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back))
}

// ---------- Queue ----------

// Always re-read storage before changing it so tabs sharing the queue don't
// overwrite each other's appends. Duplicate sends are harmless: the server
// dedupes on id.
function readQueue(): ClientEvent[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    if (raw) return JSON.parse(raw) as ClientEvent[]
    return storageOk ? [] : memoryQueue
  } catch {
    return memoryQueue
  }
}

function writeQueue(q: ClientEvent[]) {
  memoryQueue = q
  try {
    if (q.length) localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
    else localStorage.removeItem(QUEUE_KEY)
    storageOk = true
  } catch {
    storageOk = false
    // Storage unavailable or full; the in-memory copy still gets pushed.
  }
}

export function clearEventsQueue() {
  writeQueue([])
  clearTimeout(timer)
  setStats(null)
}

export function track(e: Omit<ClientEvent, 'id' | 'at' | 'day'> & Partial<Pick<ClientEvent, 'at'>>) {
  if (!isBrowser) return
  const at = e.at ?? Date.now()
  const event: ClientEvent = { ...e, id: crypto.randomUUID(), at, day: localDay(new Date(at)) }
  writeQueue([...readQueue(), event])
  schedule(FLUSH_DELAY)
}

function schedule(ms: number) {
  if (!isBrowser) return
  clearTimeout(timer)
  timer = setTimeout(() => void flush(), ms)
}

async function flush() {
  if (flushing || !serverEnabled) return
  const batch = readQueue().slice(0, BATCH)
  if (!batch.length) return
  flushing = true
  let ok = false
  try {
    const res = await logEvents({ data: { events: batch } })
    ok = true
    const sent = new Set(batch.map((e) => e.id))
    writeQueue(readQueue().filter((e) => !sent.has(e.id)))
    if (res.awarded.length) for (const l of xpListeners) l(res.awarded)
    void refreshStats()
  } catch {
    schedule(RETRY_DELAY)
  } finally {
    flushing = false
    if (ok && readQueue().length) schedule(0)
  }
}

// ---------- XP toasts ----------

type XpListener = (awarded: { id: string; xp: number }[]) => void
const xpListeners = new Set<XpListener>()

export function onXpAwarded(listener: XpListener): () => void {
  xpListeners.add(listener)
  return () => {
    xpListeners.delete(listener)
  }
}

// ---------- Stats ----------

let stats: Stats | null = null
let fetchedAt = 0
let inflight: Promise<Stats | null> | null = null
let again = false
const statsListeners = new Set<() => void>()

function setStats(next: Stats | null) {
  stats = next
  for (const l of statsListeners) l()
}

function isAuthError(err: unknown) {
  const e = err as { status?: number; message?: string } | null
  return e?.status === 401 || /sign in required/i.test(e?.message ?? '')
}

export function refreshStats(): Promise<Stats | null> {
  if (!isBrowser || !serverEnabled) return Promise.resolve(null)
  // A refresh asked for mid-fetch may have missed new events; run once more.
  if (inflight) {
    again = true
    return inflight
  }
  inflight = (async () => {
    try {
      const now = new Date()
      const next = await getStats({ data: { today: localDay(now), weekStart: weekStartDay(now) } })
      fetchedAt = Date.now()
      setStats(next)
    } catch (err) {
      // Signed out: no stats. Offline or a server hiccup: keep what we have.
      if (isAuthError(err)) setStats(null)
    } finally {
      inflight = null
      if (again) {
        again = false
        void refreshStats()
      }
    }
    return stats
  })()
  return inflight
}

function subscribe(listener: () => void) {
  statsListeners.add(listener)
  return () => {
    statsListeners.delete(listener)
  }
}

export function useStats(): Stats | null {
  const value = useSyncExternalStore(
    subscribe,
    () => stats,
    () => null,
  )
  useEffect(() => {
    if (!inflight && Date.now() - fetchedAt > FRESH_MS) void refreshStats()
  }, [])
  return value
}

if (isBrowser) {
  window.addEventListener('online', () => schedule(0))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush()
    // Back after a while (maybe a new day): pick up anything pushed elsewhere.
    else if (stats && Date.now() - fetchedAt > 60_000) void refreshStats()
  })
  // Push anything left over from a previous visit.
  if (readQueue().length) schedule(2_000)
}
