// The RPG view of each section: an ordered path of stages grouped into acts,
// ending in a boss. A stage is a set of items (a pattern, a category, a Java
// module with its articles and deck); clearing 60% of it moves the character on.
import { manifest } from '../lib/content'
import type { Stats } from '../lib/events'
import { collectionRoute, collectionsById, getItem, type Item, type Route } from './registry'
import { isDone, type ItemStatus, type StatusOf } from './status'

export type QuestId = 'dsa' | 'frontend' | 'java'

export interface StageDef {
  id: string
  title: string
  act: number
  keys: string[]
  link: Route & { search?: Record<string, string>; hash?: string }
  boss?: { kind: 'mock'; mock: 'mock:dsa' | 'mock:phone-screen'; to: string } | { kind: 'stage' }
}

export interface QuestDef {
  id: QuestId
  name: string // the character class
  realm: string
  acts: string[]
  stages: StageDef[]
}

const col = (id: string, act: number, title?: string): StageDef | null => {
  const c = collectionsById.get(id)
  if (!c || !c.keys.length) return null
  return { id, title: title ?? c.title, act, keys: c.keys, link: collectionRoute(id) }
}
const present = (s: (StageDef | null)[]) => s.filter((x): x is StageDef => !!x)

// ---------- DSA ----------

const DSA_ACTS: [string, string[]][] = [
  ['The Great Library', ['arrays-hashing', 'two-pointers', 'sliding-window', 'stack', 'binary-search', 'linked-list']],
  ['The Whispering Wood', ['trees', 'bst', 'tries', 'heap']],
  ['The Labyrinth Below', ['backtracking', 'graphs', 'advanced-graphs']],
  ['The Observatory', ['dp-1d', 'dp-2d', 'greedy']],
  ['The Moonlit Isles', ['intervals', 'math-geometry', 'bit-manipulation', 'strings']],
]

function dsaQuest(): QuestDef {
  const listed = new Set(DSA_ACTS.flatMap(([, ids]) => ids))
  const extra = manifest.patterns.map((p) => p.id).filter((id) => !listed.has(id))
  const acts = DSA_ACTS.map(([name, ids], i) => [name, i === DSA_ACTS.length - 1 ? [...ids, ...extra] : ids] as const)
  const stages = acts.flatMap(([, ids], act) => present(ids.map((id) => col(`pattern:${id}`, act))))
  stages.push({ id: 'boss:dsa', title: 'The Grand Examination', act: acts.length - 1, keys: [], link: { to: '/mock' }, boss: { kind: 'mock', mock: 'mock:dsa', to: '/mock' } })
  return { id: 'dsa', name: 'Algomancer', realm: 'Realm of Algorithms', acts: acts.map(([n]) => n), stages }
}

// ---------- Frontend ----------

const FE_ACTS: [string, string[]][] = [
  ['The Scriptorium', ['js:functions', 'output:scope-hoisting', 'output:this-binding', 'js:objects', 'output:objects-references', 'output:coercion-equality']],
  ['The Owl Tower', ['js:promises', 'output:event-loop', 'output:async-await', 'js:polyfills']],
  ["The Enchanters' Workshop", ['output:prototypes-classes', 'js:patterns', 'output:iterators-generators', 'js:strings', 'js:dom']],
  ['The Great Hall', ['hooks', 'types', 'ui']],
]

function frontendQuest(): QuestDef {
  const listed = new Set(FE_ACTS.flatMap(([, ids]) => ids))
  const extra = [...collectionsById.values()].filter((c) => c.section === 'frontend' && !listed.has(c.id) && (c.id.startsWith('js:') || c.id.startsWith('output:'))).map((c) => c.id)
  const acts = FE_ACTS.map(([name, ids], i) => [name, i === 2 ? [...ids, ...extra] : ids] as const)
  const stages = acts.flatMap(([, ids], act) => present(ids.map((id) => col(id, act, id.startsWith('output:') ? `Output: ${collectionsById.get(id)?.title}` : undefined))))
  stages.push({ id: 'boss:fe', title: 'The Viva', act: acts.length - 1, keys: [], link: { to: '/frontend/mock' }, boss: { kind: 'mock', mock: 'mock:phone-screen', to: '/frontend/mock' } })
  return { id: 'frontend', name: 'Pixelsmith', realm: 'Realm of the Browser', acts: acts.map(([n]) => n), stages }
}

// ---------- Java ----------

const JAVA_ACTS = ['Week 1: The Gatehouse Road', 'Week 2: The Forge', 'Week 3: The Spring Greenhouse', 'Week 4: The Keep']

function javaQuest(): QuestDef {
  const tracks = manifest.tracks.filter((t) => t.section === 'java').sort((a, b) => a.order - b.order)
  const stages: StageDef[] = tracks.map((t, i) => {
    // Read the module, drill its deck, then make the exercises pass.
    const keys = [...(collectionsById.get(`track:${t.id}`)?.keys ?? []), ...manifest.quizDecks.filter((d) => d.module === t.id).map((d) => `deck:${d.id}`), ...(collectionsById.get(`java:${t.id}`)?.keys ?? [])]
    const last = i === tracks.length - 1
    return {
      id: `java:${t.id}`,
      title: t.title,
      act: Math.max(0, Math.min(JAVA_ACTS.length - 1, (t.week ?? 1) - 1)),
      keys,
      link: { to: '/java', hash: `m-${t.id}` },
      boss: last ? { kind: 'stage' } : undefined,
    }
  })
  return { id: 'java', name: 'Spring Knight', realm: 'Realm of the JVM', acts: JAVA_ACTS, stages }
}

let cache: Record<QuestId, QuestDef> | null = null
export function quests(): Record<QuestId, QuestDef> {
  cache ??= { dsa: dsaQuest(), frontend: frontendQuest(), java: javaQuest() }
  return cache
}

// ---------- Progress ----------

export interface StageState {
  def: StageDef
  done: number
  total: number
  pct: number
  stars: 0 | 1 | 2 | 3
  cleared: boolean
  next?: Item // first unfinished item, for "Continue quest"
}

export interface QuestState {
  def: QuestDef
  stages: StageState[]
  current: number // index the character stands on; === stages.length when the boss is beaten
  cleared: number
  level: number
  rank: string
  progress: number // 0..1 of all items finished
  mastery: number // 0..1 of finished items mastered
  freshness: number // 0..1 of finished items not overdue
  stars: number
  points: number // house points: 10 per star, 25 per cleared stage
}

const RANKS: [number, string][] = [
  [0, 'Novice'],
  [0.2, 'Apprentice'],
  [0.4, 'Adept'],
  [0.6, 'Expert'],
  [0.85, 'Master'],
]

const finished = (s: ItemStatus) => isDone(s) || s === 'due'

export function questState(def: QuestDef, statusOf: StatusOf, stats: Stats | null): QuestState {
  let all = 0
  let doneAll = 0
  let mastered = 0
  let due = 0
  const stages: StageState[] = def.stages.map((s) => {
    if (s.boss?.kind === 'mock') {
      const boss = s.boss
      const best = Math.max(0, ...(stats?.mocks ?? []).filter((m) => m.itemKey === boss.mock).map((m) => m.score))
      const stars = (best >= 90 ? 3 : best >= 80 ? 2 : best >= 50 ? 1 : 0) as StageState['stars']
      return { def: s, done: best, total: 100, pct: best / 100, stars, cleared: best >= 80 }
    }
    const statuses = s.keys.map((k) => statusOf(k))
    const done = statuses.filter(finished).length
    const total = s.keys.length
    const m = statuses.filter((x) => x === 'mastered').length
    const d = statuses.filter((x) => x === 'due').length
    all += total
    doneAll += done
    mastered += m
    due += d
    const pct = total ? done / total : 0
    const stars = (pct >= 0.9 && m >= done / 2 && d === 0 ? 3 : pct >= 0.6 && d <= done / 2 ? 2 : pct >= 0.3 ? 1 : 0) as StageState['stars']
    const nextKey = s.keys.find((k, i) => !finished(statuses[i]) && getItem(k))
    return { def: s, done, total, pct, stars, cleared: pct >= 0.6, next: nextKey ? getItem(nextKey) : undefined }
  })
  const firstOpen = stages.findIndex((s) => !s.cleared)
  const current = firstOpen < 0 ? stages.length : firstOpen
  const cleared = stages.filter((s) => s.cleared).length
  const frac = cleared / Math.max(1, stages.length)
  const rank = current === stages.length ? 'Legend' : [...RANKS].reverse().find(([t]) => frac >= t)![1]
  const stars = stages.reduce((n, s) => n + s.stars, 0)
  return {
    def,
    stages,
    current,
    cleared,
    level: 1 + cleared + Math.floor(stars / 3),
    rank,
    progress: all ? doneAll / all : 0,
    mastery: doneAll ? mastered / doneAll : 0,
    freshness: doneAll ? 1 - due / doneAll : 1,
    stars,
    points: 10 * stars + 25 * cleared,
  }
}
