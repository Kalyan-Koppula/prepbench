import { emitActivity } from '../items/activity'
import { useSyncExternalStore } from 'react'
import { queuePush, registerStore } from '../lib/sync'

// Progress for frontend first-round items, keyed by `<kind>:<slug>`:
//   js:debounce, output:promise-vs-timeout, hook:use-previous, type:my-pick, read:<article>
export type FeKind = 'js' | 'output' | 'hook' | 'type' | 'read'

export interface FeRecord {
  status: 'attempted' | 'solved'
  attempts: number
  lastAt: number
  solvedAt?: number
  code?: Partial<Record<'js' | 'ts', string>> // js and type questions
  lang?: 'js' | 'ts'
  answer?: string // output questions: the last typed answer
}

const KEY = 'prepbench-fe'
type Store = Record<string, FeRecord>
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
  kind: 'fe',
  snapshot: () => read(),
  applyRemote: (rows) => write({ ...read(), ...(rows as Store) }),
  clear: () => write({}),
})

export const feKey = (kind: FeKind, slug: string) => `${kind}:${slug}`

export function useFeProgress(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    () => EMPTY,
  )
}

export function getFe(kind: FeKind, slug: string): FeRecord | undefined {
  return read()[feKey(kind, slug)]
}

function update(kind: FeKind, slug: string, fn: (r: FeRecord) => FeRecord, push = true) {
  const k = feKey(kind, slug)
  const all = read()
  const next = fn(all[k] ?? { status: 'attempted', attempts: 0, lastAt: Date.now() })
  write({ ...all, [k]: next })
  if (push) queuePush('fe', k, next, next.lastAt)
}

export function saveFeCode(kind: 'js' | 'type' | 'hook', slug: string, lang: 'js' | 'ts', code: string) {
  update(kind, slug, (r) => ({ ...r, lang, code: { ...r.code, [lang]: code }, lastAt: Date.now() }))
}

export function recordFeAttempt(kind: FeKind, slug: string, solved: boolean, extra: Partial<FeRecord> = {}) {
  update(kind, slug, (r) => {
    const now = Date.now()
    return {
      ...r,
      ...extra,
      attempts: r.attempts + 1,
      status: solved || r.status === 'solved' ? 'solved' : 'attempted',
      solvedAt: solved ? (r.solvedAt ?? now) : r.solvedAt,
      lastAt: now,
    }
  })
}

export function markRead(slug: string, read = true) {
  if (read) {
    if (!readAll()[feKey('read', slug)]) emitActivity({ type: 'read', itemKey: `article:${slug}` })
    update('read', slug, (r) => ({ ...r, status: 'solved', solvedAt: r.solvedAt ?? Date.now(), lastAt: Date.now() }))
  }
  else {
    const all = { ...readAll() }
    delete all[feKey('read', slug)]
    write(all)
    queuePush('fe', feKey('read', slug), null)
  }
}

function readAll() {
  return read()
}

export const isSolved = (store: Store, kind: FeKind, slug: string) => store[feKey(kind, slug)]?.status === 'solved'
