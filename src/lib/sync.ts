// Keeps the localStorage stores and D1 in step. Stores register themselves;
// every local write queues a row, and rows are pushed in small batches. On
// sign-in the server copy is pulled and applied, and anything only known
// locally is pushed up.
import { clearEventsQueue } from './events'
import { clearLocalNotes } from '../items/notes'
import { isNetworkError, markReachable } from './network'
import { deleteProgress, pullProgress, pushProgress, type Json, type ProgressRow } from '../server/fns'

export type Kind = 'dsa' | 'question' | 'primitive' | 'checklist' | 'mock' | 'quiz' | 'exercise' | 'fe' | 'review'

export interface SyncStore {
  kind: Kind
  // Current local rows, used to push what the server doesn't have yet.
  snapshot: () => Record<string, unknown>
  // Overwrite local rows with server rows, without re-queueing them.
  applyRemote: (rows: Record<string, unknown>) => void
  clear: () => void
}

const USER_KEY = 'prepbench-user'
// Unsent rows are persisted so work done offline survives a reload and is
// pushed once a connection (and a session) comes back.
const PENDING_KEY = 'prepbench-sync-pending'
const stores = new Map<Kind, SyncStore>()
const pending = new Map<string, ProgressRow>()
const rowKey = (kind: string, key: string) => `${kind}\u0000${key}`
let activeUser: string | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let flushing = false

export function registerStore(store: SyncStore) {
  stores.set(store.kind, store)
}

function savePending() {
  try {
    if (pending.size) localStorage.setItem(PENDING_KEY, JSON.stringify([...pending.values()]))
    else localStorage.removeItem(PENDING_KEY)
  } catch {
    // Storage full or blocked; rows still go out from memory.
  }
}

function loadPending() {
  try {
    const rows = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]') as ProgressRow[]
    // Notes no longer sync to the server (they go to the user's GitHub repo).
    for (const r of rows) if (r.kind !== 'notes' && !pending.has(rowKey(r.kind, r.key))) pending.set(rowKey(r.kind, r.key), r)
  } catch {
    // ignore
  }
}

export function queuePush(kind: Kind, key: string, data: unknown, updatedAt = Date.now()) {
  pending.set(rowKey(kind, key), { kind, key, data: data as Json, updated_at: updatedAt })
  savePending()
  schedule(600)
}

export function queueDelete(kind: Kind, key: string) {
  pending.delete(rowKey(kind, key))
  savePending()
  if (activeUser) deleteProgress({ data: { kind, key } }).catch(() => {})
}

function schedule(ms: number) {
  clearTimeout(timer)
  timer = setTimeout(flush, ms)
}

async function flush() {
  if (!activeUser || flushing || pending.size === 0) return
  flushing = true
  const rows = [...pending.values()]
  try {
    await pushProgress({ data: { rows } })
    markReachable(true)
    for (const r of rows) {
      const k = rowKey(r.kind, r.key)
      if (pending.get(k) === r) pending.delete(k)
    }
    savePending()
  } catch (err) {
    if (isNetworkError(err)) markReachable(false)
    schedule(15_000)
  } finally {
    flushing = false
    if (pending.size) schedule(600)
  }
}

export async function startSync(userId: string) {
  activeUser = userId
  let previous: string | null = null
  try {
    previous = localStorage.getItem(USER_KEY)
    localStorage.setItem(USER_KEY, userId)
  } catch {
    // Fine; we just can't detect a user switch.
  }
  if (previous && previous !== userId) clearLocalProgress()

  try {
    const rows = await pullProgress()
    const byKind = new Map<Kind, Record<string, unknown>>()
    for (const r of rows) {
      const kind = r.kind as Kind
      if (!byKind.has(kind)) byKind.set(kind, {})
      byKind.get(kind)![r.key] = r.data
    }
    for (const store of stores.values()) {
      const remote = byKind.get(store.kind) ?? {}
      const local = store.snapshot()
      for (const [key, data] of Object.entries(local)) {
        if (!(key in remote)) queuePush(store.kind, key, data)
      }
      // Rows still waiting to go up (edited offline) are newer than the
      // server copy; keep the local version.
      for (const key of Object.keys(remote)) if (pending.has(rowKey(store.kind, key))) delete remote[key]
      if (Object.keys(remote).length) store.applyRemote(remote)
    }
  } catch {
    // Offline or signed out; local data keeps working and syncs later.
  }
  schedule(0)
}

export function stopSync() {
  activeUser = null
  clearTimeout(timer)
}

export function clearLocalProgress() {
  pending.clear()
  savePending()
  clearEventsQueue()
  try {
    localStorage.removeItem('prepbench-continue')
  } catch {
    // ignore
  }
  for (const store of stores.values()) store.clear()
  // Notes and the GitHub connection belong to the person signing out.
  clearLocalNotes()
  try {
    for (const k of ['prepbench-notes-github', 'prepbench-notes-dirty', 'prepbench-notes-queued', 'prepbench-notes-shas', 'prepbench-notes-front']) localStorage.removeItem(k)
    localStorage.removeItem(USER_KEY)
  } catch {
    // ignore
  }
}

if (typeof window !== 'undefined') {
  loadPending()
  window.addEventListener('online', () => schedule(0))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
}
