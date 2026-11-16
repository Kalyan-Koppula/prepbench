import { useSyncExternalStore } from 'react'
import { getRecord } from '../dsa/progress'
import { manifest } from '../lib/content'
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
    read,
  )
}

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
  const pool = manifest.problems.filter((p) => !opts.list || p.lists.includes(opts.list))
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
  try {
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as MockSession[]
    localStorage.setItem(HISTORY_KEY, JSON.stringify([ended, ...history].slice(0, 30)))
  } catch {
    // History is a nice-to-have.
  }
}

export function clearMock() {
  write(null)
}

export function mockHistory(): MockSession[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]')
  } catch {
    return []
  }
}
