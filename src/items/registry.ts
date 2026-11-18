// One registry for everything you can practise or read. Lists, plans,
// review, search and prev/next navigation all resolve items through here.
import { manifest, patternsById, tracksById } from '../lib/content'
import type { Difficulty, Frequency, PlanItem } from '../lib/contentTypes'

export type ItemKind = 'dsa' | 'js' | 'output' | 'hook' | 'type' | 'ui' | 'java' | 'article' | 'deck'
export type Section = 'dsa' | 'frontend' | 'java' | 'read'

export interface Item {
  key: string // `${kind}:${slug}`
  kind: ItemKind
  slug: string
  title: string
  difficulty?: Difficulty
  frequency?: Frequency
  section: Section
  collection: string // collection id
  tags: string[]
  lists: string[]
  gradable: boolean
}

export interface Collection {
  id: string
  title: string
  section: Section
  keys: string[]
}

export const KIND_LABEL: Record<ItemKind, string> = {
  dsa: 'DSA',
  js: 'JS coding',
  output: 'Output',
  hook: 'React hook',
  type: 'TS types',
  ui: 'UI coding',
  java: 'Java exercise',
  article: 'Read',
  deck: 'Flashcards',
}

export const GRADABLE: ItemKind[] = ['dsa', 'js', 'output', 'hook', 'type', 'ui', 'java']

export const itemKey = (kind: ItemKind, slug: string) => `${kind}:${slug}`

const items: Item[] = []
const collections = new Map<string, Collection>()

function addCollection(id: string, title: string, section: Section) {
  if (!collections.has(id)) collections.set(id, { id, title, section, keys: [] })
}
function add(item: Omit<Item, 'key' | 'gradable' | 'tags' | 'lists'> & Partial<Pick<Item, 'tags' | 'lists'>>) {
  const full: Item = { ...item, key: itemKey(item.kind, item.slug), gradable: GRADABLE.includes(item.kind), tags: item.tags ?? [], lists: item.lists ?? [] }
  items.push(full)
  collections.get(full.collection)?.keys.push(full.key)
}

for (const pt of manifest.patterns) addCollection(`pattern:${pt.id}`, pt.title, 'dsa')
for (const p of manifest.problems) add({ kind: 'dsa', slug: p.slug, title: p.title, difficulty: p.difficulty, section: 'dsa', collection: `pattern:${p.pattern}`, tags: p.tags, lists: p.lists })

const f = manifest.frontend
for (const c of f.jsCategories) addCollection(`js:${c.id}`, c.title, 'frontend')
for (const q of f.jsQuestions) add({ kind: 'js', slug: q.slug, title: q.title, difficulty: q.difficulty, frequency: q.frequency, section: 'frontend', collection: `js:${q.category}`, tags: q.tags })
for (const c of f.outputCategories) addCollection(`output:${c.id}`, c.title, 'frontend')
for (const q of f.outputQuestions) add({ kind: 'output', slug: q.slug, title: q.title, difficulty: q.difficulty, frequency: q.frequency, section: 'frontend', collection: `output:${q.category}`, tags: q.tags })
addCollection('hooks', 'React hooks', 'frontend')
for (const q of f.hooks) add({ kind: 'hook', slug: q.slug, title: q.title, difficulty: q.difficulty, frequency: q.frequency, section: 'frontend', collection: 'hooks', tags: q.tags })
addCollection('types', 'TypeScript types', 'frontend')
for (const q of f.typeChallenges) add({ kind: 'type', slug: q.slug, title: q.title, difficulty: q.difficulty, frequency: q.frequency, section: 'frontend', collection: 'types', tags: q.tags })
addCollection('ui', 'UI coding', 'frontend')
for (const q of manifest.ui) add({ kind: 'ui', slug: q.id, title: q.title, difficulty: q.difficulty, section: 'frontend', collection: 'ui', tags: [q.category] })

for (const t of manifest.tracks.filter((t) => t.section === 'java')) addCollection(`java:${t.id}`, t.title, 'java')
for (const e of manifest.exercises) add({ kind: 'java', slug: e.id, title: e.title, section: 'java', collection: `java:${e.module}` })

for (const t of manifest.tracks) addCollection(`track:${t.id}`, t.title, t.section === 'java' ? 'java' : 'read')
for (const a of manifest.articles) add({ kind: 'article', slug: a.slug, title: a.title, section: tracksById.get(a.track)?.section === 'java' ? 'java' : 'read', collection: `track:${a.track}` })

addCollection('decks', 'Flashcards', 'read')
for (const d of manifest.quizDecks) add({ kind: 'deck', slug: d.id, title: d.title, section: (tracksById.get(d.module)?.section as Section) === 'java' ? 'java' : tracksById.get(d.module)?.section === 'frontend' ? 'frontend' : 'read', collection: 'decks' })

export const allItems: readonly Item[] = items
export const itemsByKey = new Map(items.map((i) => [i.key, i]))
export const collectionsById: ReadonlyMap<string, Collection> = collections
export const getItem = (key: string) => itemsByKey.get(key)

const PLAN_TO_KIND: Record<PlanItem['kind'], ItemKind> = { read: 'article', js: 'js', output: 'output', deck: 'deck', hook: 'hook', type: 'type', ui: 'ui', problem: 'dsa', java: 'java' }
export const planItemKey = (p: PlanItem) => itemKey(PLAN_TO_KIND[p.kind], p.ref)

// ---------- Lists (the filterable index pages) ----------

export type ListId = 'dsa' | 'js' | 'output' | 'hooks' | 'types' | 'ui' | 'java'

export const LISTS: Record<ListId, { title: string; kind: ItemKind; route: string; section: Section }> = {
  dsa: { title: 'Problems', kind: 'dsa', route: '/problems', section: 'dsa' },
  js: { title: 'JS coding', kind: 'js', route: '/frontend/js', section: 'frontend' },
  output: { title: 'What gets logged?', kind: 'output', route: '/frontend/output', section: 'frontend' },
  hooks: { title: 'React hooks', kind: 'hook', route: '/frontend/hooks', section: 'frontend' },
  types: { title: 'TypeScript types', kind: 'type', route: '/frontend/types', section: 'frontend' },
  ui: { title: 'UI coding', kind: 'ui', route: '/frontend/questions', section: 'frontend' },
  java: { title: 'Java exercises', kind: 'java', route: '/java/exercises', section: 'java' },
}

export const listOfKind = (kind: ItemKind): ListId | undefined => (Object.keys(LISTS) as ListId[]).find((id) => LISTS[id].kind === kind)

// ---------- Routes ----------

export interface Route {
  to: string
  params?: Record<string, string>
}

export function itemRoute(item: Item): Route {
  switch (item.kind) {
    case 'dsa':
      return { to: '/problems/$slug', params: { slug: item.slug } }
    case 'js':
      return { to: '/frontend/js/$slug', params: { slug: item.slug } }
    case 'output':
      return { to: '/frontend/output/$slug', params: { slug: item.slug } }
    case 'hook':
      return { to: '/frontend/hooks/$slug', params: { slug: item.slug } }
    case 'type':
      return { to: '/frontend/types/$slug', params: { slug: item.slug } }
    case 'ui':
      return { to: '/frontend/questions/$id', params: { id: item.slug } }
    case 'java':
      return { to: '/java/exercises/$id', params: { id: item.slug } }
    case 'article':
      return { to: '/read/$slug', params: { slug: item.slug } }
    case 'deck':
      return { to: '/quiz/$deck', params: { deck: item.slug } }
  }
}

export function collectionRoute(id: string): Route & { search?: Record<string, string> } {
  const [kind, rest] = id.includes(':') ? [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)] : [id, '']
  switch (kind) {
    case 'pattern':
      return { to: '/problems/patterns/$id', params: { id: rest } }
    case 'js':
      return { to: '/frontend/js', search: { cat: rest } }
    case 'output':
      return { to: '/frontend/output', search: { cat: rest } }
    case 'hooks':
      return { to: '/frontend/hooks' }
    case 'types':
      return { to: '/frontend/types' }
    case 'ui':
      return { to: '/frontend/questions' }
    case 'java':
      return { to: '/java' }
    case 'track':
      return tracksById.get(rest)?.section === 'java' ? { to: '/java' } : { to: '/read' }
    default:
      return { to: '/' }
  }
}

export const patternTitle = (id: string) => patternsById.get(id)?.title ?? id
