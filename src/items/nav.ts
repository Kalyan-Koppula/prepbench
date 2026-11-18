// Navigation context: an item page knows where you came from (a filtered
// list, a plan, the review queue, a collection) through `?from=` plus the
// list's own filter params, and prev/next walk that exact sequence.
import { useHydrated, useNavigate, useSearch } from '@tanstack/react-router'
import { useCallback, useMemo } from 'react'
import { manifest } from '../lib/content'
import { allItems, collectionRoute, collectionsById, getItem, itemRoute, LISTS, listOfKind, planItemKey, type Item, type ListId, type Route } from './registry'
import { isDue, useReviews } from './review'
import { STATUS_LABEL, useItemStatus, type ItemStatus, type StatusOf } from './status'

export interface NavSearch {
  from?: string
  difficulty?: string
  status?: string
  often?: string
  list?: string
  q?: string
  cat?: string
  tab?: string
}

const NAV_KEYS = ['from', 'difficulty', 'status', 'often', 'list', 'q', 'cat', 'tab'] as const
export const FILTER_KEYS = ['difficulty', 'status', 'often', 'list', 'q', 'cat'] as const

export function validateNavSearch(s: Record<string, unknown>): NavSearch {
  const out: NavSearch = {}
  for (const k of NAV_KEYS) {
    const v = s[k]
    if (typeof v === 'string' && v) out[k] = v
    else if (typeof v === 'number' || v === true) out[k] = k === 'often' ? 'yes' : String(v)
  }
  return out
}

export const filtersOf = (s: NavSearch): NavSearch => Object.fromEntries(FILTER_KEYS.filter((k) => s[k]).map((k) => [k, s[k]]))

export function matchesFilters(item: Item, f: NavSearch, statusOf: StatusOf, ignoreStatus = false) {
  if (f.difficulty && item.difficulty !== f.difficulty) return false
  if (f.often && item.frequency !== 'high') return false
  if (f.list && !item.lists.includes(f.list)) return false
  if (f.cat && item.collection !== f.cat && !item.collection.endsWith(`:${f.cat}`)) return false
  if (f.q) {
    const q = f.q.toLowerCase()
    if (!item.title.toLowerCase().includes(q) && !item.tags.some((t) => t.toLowerCase().includes(q))) return false
  }
  if (!ignoreStatus && f.status && statusOf(item) !== (f.status as ItemStatus)) return false
  return true
}

type Context = { type: 'list'; id: ListId } | { type: 'plan'; id: string } | { type: 'review' } | { type: 'col'; id: string }

export function parseFrom(from: string | undefined, item: Item | undefined): Context {
  if (from === 'review') return { type: 'review' }
  if (from?.startsWith('list:') && from.slice(5) in LISTS) return { type: 'list', id: from.slice(5) as ListId }
  if (from?.startsWith('plan:')) return { type: 'plan', id: from.slice(5) }
  if (from?.startsWith('col:')) return { type: 'col', id: from.slice(4) }
  return { type: 'col', id: item?.collection ?? '' }
}

export function dueKeys(reviews: ReturnType<typeof useReviews>, now = Date.now()) {
  return Object.entries(reviews)
    .filter(([k, r]) => isDue(r, now) && getItem(k)?.gradable)
    .sort((a, b) => a[1].dueAt - b[1].dueAt)
    .map(([k]) => k)
}

function baseKeys(ctx: Context, current: string, reviews: ReturnType<typeof useReviews>): string[] {
  switch (ctx.type) {
    case 'list': {
      const kind = LISTS[ctx.id].kind
      return allItems.filter((i) => i.kind === kind).map((i) => i.key)
    }
    case 'plan': {
      const plan = manifest.plans.find((p) => p.id === ctx.id)
      return plan ? [...new Set(plan.sections.flatMap((s) => s.items.map(planItemKey)))].filter((k) => getItem(k)) : []
    }
    case 'review': {
      const due = dueKeys(reviews)
      return due.includes(current) ? due : [current, ...due]
    }
    case 'col':
      return collectionsById.get(ctx.id)?.keys ?? []
  }
}

export function contextLabel(ctx: Context, f: NavSearch) {
  const bits: string[] = []
  switch (ctx.type) {
    case 'list':
      bits.push(LISTS[ctx.id].title)
      break
    case 'plan':
      bits.push(manifest.plans.find((p) => p.id === ctx.id)?.title ?? 'Plan')
      break
    case 'review':
      return 'Review queue'
    case 'col':
      bits.push(collectionsById.get(ctx.id)?.title ?? 'Collection')
  }
  if (f.cat) bits.push(collectionsById.get(f.cat)?.title ?? [...collectionsById.values()].find((c) => c.id.endsWith(`:${f.cat}`))?.title ?? f.cat)
  if (f.difficulty) bits.push(f.difficulty)
  if (f.status) bits.push(STATUS_LABEL[f.status as ItemStatus] ?? f.status)
  if (f.often) bits.push('Asked often')
  if (f.list) bits.push(f.list === 'neetcode150' ? 'NeetCode 150' : f.list === 'striver' ? 'Striver' : f.list)
  if (f.q) bits.push(`“${f.q}”`)
  return bits.join(' · ')
}

function backRoute(ctx: Context, f: NavSearch): Route & { search?: Record<string, string> } {
  switch (ctx.type) {
    case 'list':
      return { to: LISTS[ctx.id].route, search: f as Record<string, string> }
    case 'plan':
      return { to: '/plans/$id', params: { id: ctx.id } }
    case 'review':
      return { to: '/review' }
    case 'col':
      return collectionRoute(ctx.id)
  }
}

export interface ItemNavState {
  item: Item | undefined
  prev?: Item
  next?: Item
  nextUnsolved?: Item
  position: number // 1-based within the filtered sequence; 0 when the current item no longer matches
  total: number
  label: string
  back: Route & { search?: Record<string, string> }
  linkSearch: NavSearch // pass to item links to stay in this context
}

const UNSOLVED: ItemStatus[] = ['new', 'attempted', 'due']

export function computeNav(key: string, search: NavSearch, statusOf: StatusOf, reviews: ReturnType<typeof useReviews>): ItemNavState {
  const item = getItem(key)
  const ctx = parseFrom(search.from, item)
  const f = ctx.type === 'list' ? filtersOf(search) : {}
  const keys = baseKeys(ctx, key, reviews)
  const items = keys.map((k) => getItem(k)!).filter(Boolean)
  const at = keys.indexOf(key)
  const ok = (i: Item) => i.key !== key && matchesFilters(i, f, statusOf)
  const after = at >= 0 ? items.slice(at + 1) : items
  const before = at >= 0 ? items.slice(0, at).reverse() : []
  const filtered = items.filter((i) => i.key === key || matchesFilters(i, f, statusOf))
  const position = item && matchesFilters(item, f, statusOf) ? filtered.findIndex((i) => i.key === key) + 1 : 0
  const unsolved = (i: Item) => ok(i) && matchesFilters(i, f, statusOf, true) && UNSOLVED.includes(statusOf(i))
  const linkSearch: NavSearch = { ...(search.from ? { from: search.from } : {}), ...f }
  return {
    item,
    prev: ctx.type === 'review' ? undefined : before.find(ok),
    next: after.find(ok),
    nextUnsolved: [...after, ...(at >= 0 ? items.slice(0, at) : [])].find(unsolved),
    position,
    total: filtered.length,
    label: contextLabel(ctx, f),
    back: backRoute(ctx, f),
    linkSearch,
  }
}

const NO_SEARCH: NavSearch = {}

// Pages are prerendered without a query string, so the first client render
// (hydration) must ignore it too; the real search applies right after.
export function useNavSearch(): NavSearch {
  const search = useSearch({ strict: false }) as NavSearch
  return useHydrated() ? search : NO_SEARCH
}

export function useItemNav(key: string): ItemNavState {
  const search = useNavSearch()
  const statusOf = useItemStatus()
  const reviews = useReviews()
  return useMemo(() => computeNav(key, search, statusOf, reviews), [key, search, statusOf, reviews])
}

// Navigate to another item while keeping the context.
export function useGoToItem() {
  const navigate = useNavigate()
  return useCallback(
    (item: Item, search: NavSearch) => {
      const r = itemRoute(item)
      navigate({ to: r.to as never, params: r.params as never, search: search as never })
    },
    [navigate],
  )
}

// Context for links rendered by a list page.
export function listContext(id: ListId, filters: NavSearch): NavSearch {
  return { from: `list:${id}`, ...filtersOf(filters) }
}

export function defaultContextFor(item: Item): NavSearch {
  const list = listOfKind(item.kind)
  return list ? { from: `list:${list}` } : {}
}

// Active tab of an item page, kept in `?tab=`.
export function useTabParam(fallback: string): [string, (tab: string) => void] {
  const search = useNavSearch()
  const navigate = useNavigate()
  const tab = search.tab ?? fallback
  const set = useCallback(
    (t: string) => {
      navigate({ to: '.', search: ((prev: NavSearch) => ({ ...prev, tab: t === fallback ? undefined : t })) as never, replace: true })
    },
    [navigate, fallback],
  )
  return [tab, set]
}
