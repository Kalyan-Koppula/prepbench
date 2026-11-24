import { emitActivity } from '../items/activity'
import { useSyncExternalStore } from 'react'
import { queuePush, registerStore } from '../lib/sync'
import { getRecord } from '../dsa/progress'
import { freeKeys, manifest } from '../lib/content'
import { readProfileCookie } from '../lib/profile'
import { hasFullAccess } from '../server/auth'
import type { Difficulty, ProblemMeta } from '../lib/contentTypes'

export type Mix = 'easy-medium' | 'medium' | 'medium-hard'

export interface MockSession {
  id: string
  slugs: string[]
  minutes: number
  startedAt: number
  index: number
  endedAt?: number
  solved: string[]
}

export interface MockOptions {
  minutes: number
  count: number
  mix: Mix
  list?: string // restrict to a list id
}

const KEY = 'prepbench-mock'
const HISTORY_KEY = 'prepbench-mock-history'
const listeners = new Set<() => void>()
let cache: MockSession | null | undefined

const MIXES: Record<Mix, Difficulty[]> = {
  'easy-medium': ['Easy', 'Medium'],
  medium: ['Medium', 'Medium'],
  'medium-hard': ['Medium', 'Hard'],
}

function read(): MockSession | null {
  if (cache !== undefined) return cache
  if (typeof localStorage === 'undefined') return null
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    cache = null
  }
  return cache ?? null
}

function write(s: MockSession | null) {
  cache = s
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s))
    else localStorage.removeItem(KEY)
  } catch {
    // Session still works in memory.
  }
  listeners.forEach((l) => l())
}

export function useMockSession() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    () => null,
  )
}

let historyCache: MockSession[] | null = null

function writeHistory(list: MockSession[]) {
  historyCache = list.sort((a, b) => b.startedAt - a.startedAt).slice(0, 30)
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(historyCache))
  } catch {
    // History is a nice-to-have.
  }
}

registerStore({
  kind: 'mock',
  snapshot: () => Object.fromEntries(mockHistory().map((s) => [s.id, s])),
  applyRemote(rows) {
    const byId = new Map(mockHistory().map((s) => [s.id, s]))
    for (const s of Object.values(rows) as MockSession[]) byId.set(s.id, s)
    writeHistory([...byId.values()])
  },
  clear() {
    writeHistory([])
    write(null)
  },
})

function shuffle<T>(arr: T[]) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Prefers problems never opened, then attempted-but-unsolved, then anything;
// avoids two problems from the same pattern.
function pick(opts: MockOptions): string[] {
  // Without full access, only the free sample can be opened.
  const full = hasFullAccess(readProfileCookie())
  const pool = manifest.problems.filter((p) => (!opts.list || p.lists.includes(opts.list)) && (full || freeKeys.has(`dsa:${p.slug}`)))
  const rank = (p: ProblemMeta) => {
    const r = getRecord(p.slug)
    return !r ? 0 : r.status !== 'solved' ? 1 : 2
  }
  const chosen: ProblemMeta[] = []
  const wanted = Array.from({ length: opts.count }, (_, i) => MIXES[opts.mix][Math.min(i, 1)])
  for (const difficulty of wanted) {
    const candidates = shuffle(pool.filter((p) => p.difficulty === difficulty && !chosen.includes(p)))
    candidates.sort((a, b) => rank(a) - rank(b))
    const fresh = candidates.find((p) => !chosen.some((c) => c.pattern === p.pattern)) ?? candidates[0]
    if (fresh) chosen.push(fresh)
  }
  return chosen.map((p) => p.slug)
}

export function startMock(opts: MockOptions): string {
  const slugs = pick(opts)
  write({ id: crypto.randomUUID(), slugs, minutes: opts.minutes, startedAt: Date.now(), index: 0, solved: [] })
  return '/mock/session'
}

export function setMockIndex(index: number) {
  const s = read()
  if (s) write({ ...s, index })
}

export function markMockSolved(slug: string) {
  const s = read()
  if (s && !s.endedAt && !s.solved.includes(slug)) write({ ...s, solved: [...s.solved, slug] })
}

export function endMock() {
  const s = read()
  if (!s || s.endedAt) return
  const ended = { ...s, endedAt: Math.min(Date.now(), s.startedAt + s.minutes * 60_000) }
  write(ended)
  writeHistory([ended, ...mockHistory()])
  queuePush('mock', ended.id, ended, ended.endedAt)
  emitActivity({ type: 'mock', itemKey: 'mock:dsa', score: s.slugs.length ? Math.round((s.solved.length / s.slugs.length) * 100) : 0 })
}

export function clearMock() {
  write(null)
}

// Cached so it can back useSyncExternalStore without a fresh array per read.
export function mockHistory(): MockSession[] {
  if (historyCache) return historyCache
  if (typeof localStorage === 'undefined') return []
  try {
    historyCache = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]')
  } catch {
    historyCache = []
  }
  return historyCache!
}
