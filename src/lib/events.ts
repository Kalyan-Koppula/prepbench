// Client side of gamification. `track` appends an event to a localStorage
// queue that the outbox (./outbox.ts) sends in batches (append-only, so nothing
// is coalesced); the server computes XP. `useStats` shares one cached copy of
// the server's derived stats across components; each send that carries events
// returns fresh stats with it.
import { useEffect, useSyncExternalStore } from 'react'
import { getStats, type Stats } from '../server/gamification'
import { localDay, weekStartDay } from './dates'
import { scheduleOutbox, setEventSource } from './outbox'
import type { ClientEvent } from './xp'

export type { Stats } from '../server/gamification'
export type { ClientEvent, EventType } from './xp'
export { localDay, weekStartDay } from './dates'

const QUEUE_KEY = 'prepbench-events-queue'
// Mounting several components that use stats shouldn't refetch each time.
const FRESH_MS = 5_000

const isBrowser = typeof window !== 'undefined'
// Fallback when localStorage is unavailable or full.
let memoryQueue: ClientEvent[] = []
let storageOk = true
// Only approved accounts talk to the server. Pending ones still queue events
// locally, so the work counts once an admin approves them.
let serverEnabled = false

export function setEventsServerEnabled(on: boolean) {
  serverEnabled = on
  if (on) scheduleOutbox(0)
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
  setStats(null)
}

export function track(e: Omit<ClientEvent, 'id' | 'at' | 'day'> & Partial<Pick<ClientEvent, 'at'>>) {
  if (!isBrowser) return
  const at = e.at ?? Date.now()
  const event: ClientEvent = { ...e, id: crypto.randomUUID(), at, day: localDay(new Date(at)) }
  writeQueue([...readQueue(), event])
  scheduleOutbox()
}

setEventSource({
  take: (max) => (serverEnabled ? readQueue().slice(0, max) : []),
  sent: (batch, result) => {
    if (!batch.length) return
    const sent = new Set(batch.map((e) => e.id))
    writeQueue(readQueue().filter((e) => !sent.has(e.id)))
    if (result.awarded.length) for (const l of xpListeners) l(result.awarded)
    if (result.stats) {
      fetchedAt = Date.now()
      setStats(result.stats)
    }
  },
})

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
  document.addEventListener('visibilitychange', () => {
    // Back after a while (maybe a new day): pick up anything pushed elsewhere.
    if (document.visibilityState === 'visible' && stats && Date.now() - fetchedAt > 60_000) void refreshStats()
  })
  // Push anything left over from a previous visit.
  if (readQueue().length) scheduleOutbox(2_000)
}
