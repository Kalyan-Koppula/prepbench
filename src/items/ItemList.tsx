import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { cx, DifficultyText, ProgressBar, StatusSquare } from '../components/ui'
import { FrequencyLabel } from '../fe/FeLayout'
import { freeKeys } from '../lib/content'
import { useSession } from '../lib/session'
import { hasFullAccess } from '../server/auth'
import { ItemLink } from './ItemNav'
import { MasteryBadge, useMastery } from './mastery'
import { listContext, matchesFilters, useNavSearch, type NavSearch } from './nav'
import { allItems, collectionRoute, collectionsById, LISTS, type Item, type ListId } from './registry'
import { isDone, STATUS_LABEL, useItemStatus, type ItemStatus } from './status'

const STATUSES: ItemStatus[] = ['new', 'attempted', 'solved', 'due', 'mastered']
const LIST_LABELS: Record<string, string> = { neetcode150: 'NeetCode 150', striver: 'Striver', extra: 'Extra' }

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cx('rounded-md px-2.5 py-1 text-[13px] whitespace-nowrap', active ? 'bg-sunken font-semibold text-ink' : 'text-graphite hover:text-ink')}>
      {children}
    </button>
  )
}

// One index page for every kind of practice item. Every filter lives in the
// URL, and item links carry the filters so prev/next on the item page walk
// exactly this list.
export function ItemList({ listId, intro, header }: { listId: ListId; intro: ReactNode; header?: ReactNode }) {
  const def = LISTS[listId]
  const search = useNavSearch()
  const navigate = useNavigate()
  const statusOf = useItemStatus()
  const mastery = useMastery()
  const items = useMemo(() => allItems.filter((i) => i.kind === def.kind), [def.kind])
  const [q, setQ] = useState(search.q ?? '')
  useEffect(() => setQ(search.q ?? ''), [search.q])

  const set = (key: keyof NavSearch, value: string | undefined) =>
    navigate({ to: '.', search: ((prev: NavSearch) => ({ ...prev, [key]: value || undefined })) as never, replace: true })

  // Debounce the search box into the URL.
  useEffect(() => {
    if ((search.q ?? '') === q) return
    const t = setTimeout(() => set('q', q.trim() || undefined), 250)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const filters: NavSearch = { difficulty: search.difficulty, status: search.status, often: search.often, list: search.list, q: search.q, cat: search.cat }
  const linkSearch = listContext(listId, filters)
  const filtered = items.filter((i) => matchesFilters(i, filters, statusOf))
  const hasDifficulty = items.some((i) => i.difficulty)
  const hasFrequency = items.some((i) => i.frequency)
  const lists = [...new Set(items.flatMap((i) => i.lists))].filter((l) => l !== 'extra')
  const cols = [...new Set(items.map((i) => i.collection))]
  const showCats = cols.length > 1
  const done = items.filter((i) => isDone(statusOf(i))).length
  const active = Object.values(filters).some(Boolean)

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20">
      <header className="pt-10 pb-6">
        {header}
        <h1 className="text-3xl font-extrabold tracking-tight">{def.title}</h1>
        <div className="mt-1 max-w-2xl text-graphite">{intro}</div>
        <div className="mt-3 flex items-center gap-3 text-sm tabular-nums text-graphite">
          {done}/{items.length} solved
          <ProgressBar value={done} total={items.length} className="w-40" />
        </div>
      </header>

      <div className="sticky top-12 z-20 -mx-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-rule bg-paper/95 px-4 py-2 backdrop-blur">
        <label className="min-w-40 flex-1">
          <span className="sr-only">Filter by title or tag</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by title or tag" className="h-8 w-full rounded-md border border-rule bg-raised px-3 text-sm outline-none placeholder:text-faint focus:border-accent" />
        </label>
        {hasDifficulty && (
          <div className="flex" role="group" aria-label="Difficulty">
            <Chip active={!filters.difficulty} onClick={() => set('difficulty', undefined)}>
              All
            </Chip>
            {(['Easy', 'Medium', 'Hard'] as const).map((d) => (
              <Chip key={d} active={filters.difficulty === d} onClick={() => set('difficulty', d)}>
                {d}
              </Chip>
            ))}
          </div>
        )}
        {hasFrequency && (
          <Chip active={!!filters.often} onClick={() => set('often', filters.often ? undefined : 'yes')}>
            Asked often
          </Chip>
        )}
        {showCats && (
          <label>
            <span className="sr-only">Topic</span>
            <select value={filters.cat ?? ''} onChange={(e) => set('cat', e.target.value)} className="h-8 max-w-48 rounded-md border border-rule bg-raised px-2 text-sm">
              <option value="">All topics</option>
              {cols.map((c) => (
                <option key={c} value={c.slice(c.indexOf(':') + 1)}>
                  {collectionsById.get(c)?.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {lists.length > 0 && (
          <label>
            <span className="sr-only">List</span>
            <select value={filters.list ?? ''} onChange={(e) => set('list', e.target.value)} className="h-8 rounded-md border border-rule bg-raised px-2 text-sm">
              <option value="">All lists</option>
              {lists.map((l) => (
                <option key={l} value={l}>
                  {LIST_LABELS[l] ?? l}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <span className="sr-only">Status</span>
          <select value={filters.status ?? ''} onChange={(e) => set('status', e.target.value)} className="h-8 rounded-md border border-rule bg-raised px-2 text-sm">
            <option value="">Any status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {active && (
        <p className="mt-3 flex items-center gap-3 text-sm text-graphite" role="status">
          Showing {filtered.length} of {items.length}.
          <button type="button" onClick={() => navigate({ to: '.', search: {} as never, replace: true })} className="underline underline-offset-4 hover:text-ink">
            Clear filters
          </button>
        </p>
      )}

      <div className="mt-6 space-y-10">
        {cols.map((c, index) => {
          const col = collectionsById.get(c)
          const rows = filtered.filter((i) => i.collection === c)
          if (!rows.length) return null
          const all = items.filter((i) => i.collection === c)
          const solved = all.filter((i) => isDone(statusOf(i))).length
          const m = mastery(c)
          const r = collectionRoute(c)
          return (
            // Groups past the first two start below the fold: let the browser skip their layout and paint.
            <section key={c} aria-label={col?.title} className={index >= 2 ? 'pb-deferred' : undefined}>
              {showCats && (
                <div className="flex items-end justify-between gap-4 border-b border-rule-strong pb-2">
                  <h2 className="flex min-w-0 items-center gap-2 text-lg font-bold tracking-tight">
                    {r.to.includes('$') ? (
                      <Link to={r.to as never} params={r.params as never} className="truncate hover:text-accent">
                        {col?.title}
                      </Link>
                    ) : (
                      <span className="truncate">{col?.title}</span>
                    )}
                    <MasteryBadge tier={m.tier} withLabel />
                  </h2>
                  <div className="w-24 shrink-0 text-right text-sm tabular-nums text-graphite">
                    {solved}/{all.length}
                    <ProgressBar value={solved} total={all.length} className="mt-1" />
                  </div>
                </div>
              )}
              <ul>
                {rows.map((i) => (
                  <Row key={i.key} item={i} status={statusOf(i)} search={linkSearch} />
                ))}
              </ul>
            </section>
          )
        })}
        {filtered.length === 0 && <p className="py-12 text-center text-graphite">Nothing matches these filters.</p>}
      </div>
    </div>
  )
}

function Row({ item, status, search }: { item: Item; status: ItemStatus; search: NavSearch }) {
  const { user } = useSession()
  const locked = !hasFullAccess(user) && !freeKeys.has(item.key)
  return (
    <li className="border-b border-rule last:border-0">
      <ItemLink item={item} search={search} className="group flex items-center gap-3 px-1 py-2.5 hover:bg-sunken">
        <StatusSquare status={status} />
        <span className="min-w-0 flex-1 truncate font-medium group-hover:text-accent">{item.title}</span>
        {locked ? (
          <span className="text-xs text-faint" title="Sign in and get approved to open">
            Members
          </span>
        ) : (
          !hasFullAccess(user) && <span className="rounded bg-mark/20 px-1.5 text-xs leading-5 text-ink">Free</span>
        )}
        <span className="hidden gap-1.5 md:flex">
          {item.lists
            .filter((l) => l !== 'extra')
            .map((l) => (
              <span key={l} className="rounded border border-rule px-1.5 text-xs leading-5 text-graphite">
                {LIST_LABELS[l] ?? l}
              </span>
            ))}
        </span>
        {item.frequency && <FrequencyLabel value={item.frequency} />}
        {item.difficulty && <DifficultyText value={item.difficulty} className="w-16 text-right text-sm" />}
      </ItemLink>
    </li>
  )
}
