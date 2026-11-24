// Sends everything waiting for the server in one request: progress rows from
// the stores (sync.ts) and activity events (events.ts). Both queues persist in
// localStorage first; the outbox only decides when to send: a second after the
// last write, at once when the tab is hidden or the connection returns, and
// every 15 s while the server can't be reached.
import type { ProgressRow } from '../server/fns'
import { sendOutbox, type OutboxResult } from '../server/outbox'
import { localDay, weekStartDay } from './dates'
import { isNetworkError, markReachable } from './network'
import type { ClientEvent } from './xp'

export const OUTBOX_DELAY = 1_000
const RETRY_DELAY = 15_000
// The server's per-request limits (cleanRows, cleanEvents).
const MAX_ROWS = 500
const MAX_EVENTS = 100

export interface OutboxSource<T> {
  // Up to `max` items ready to send; none while this source is paused.
  take: (max: number) => T[]
  // The server stored `items` (called on every successful send).
  sent: (items: T[], result: OutboxResult) => void
}

const isBrowser = typeof window !== 'undefined'
let rows: OutboxSource<ProgressRow> | null = null
let events: OutboxSource<ClientEvent> | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let flushing = false

export function setRowSource(source: OutboxSource<ProgressRow>) {
  rows = source
}

export function setEventSource(source: OutboxSource<ClientEvent>) {
  events = source
}

export function scheduleOutbox(ms = OUTBOX_DELAY) {
  if (!isBrowser) return
  clearTimeout(timer)
  timer = setTimeout(() => void flushOutbox(), ms)
}

export function cancelOutbox() {
  clearTimeout(timer)
}

const waiting = () => !!(rows?.take(1).length || events?.take(1).length)

export async function flushOutbox() {
  if (flushing) return
  const r = rows?.take(MAX_ROWS) ?? []
  const e = events?.take(MAX_EVENTS) ?? []
  if (!r.length && !e.length) return
  flushing = true
  let ok = false
  try {
    const now = new Date()
    // New events change XP, so ask for fresh stats in the same request.
    const stats = e.length ? { today: localDay(now), weekStart: weekStartDay(now) } : undefined
    const result = await sendOutbox({ data: { rows: r, events: e, stats } })
    ok = true
    markReachable(true)
    rows?.sent(r, result)
    events?.sent(e, result)
  } catch (err) {
    if (isNetworkError(err)) markReachable(false)
    scheduleOutbox(RETRY_DELAY)
  } finally {
    flushing = false
    if (ok && waiting()) scheduleOutbox(0)
  }
}

if (isBrowser) {
  window.addEventListener('online', () => scheduleOutbox(0))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushOutbox()
  })
}
