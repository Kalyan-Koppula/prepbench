import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { cx, DifficultyText, ProgressBar, StatusSquare, statusOf, type Status } from '../components/ui'
import { useDsaProgress } from '../dsa/progress'
import { LIST_LABELS, manifest } from '../lib/content'
import type { Difficulty } from '../lib/contentTypes'

const DIFFS: (Difficulty | 'all')[] = ['all', 'Easy', 'Medium', 'Hard']
const STATUSES: { id: Status | 'all'; label: string }[] = [
  { id: 'all', label: 'Any status' },
  { id: 'todo', label: 'Not started' },
  { id: 'attempted', label: 'Attempted' },
  { id: 'solved', label: 'Solved' },
  { id: 'due', label: 'Due for review' },
]

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md border border-rule bg-raised p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cx('rounded px-2.5 py-1 text-[13px]', value === o.id ? 'bg-sunken font-semibold text-ink' : 'text-graphite hover:text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export default function ProblemList() {
  const progress = useDsaProgress()
  const search = useSearch({ from: '/problems/' })
  const navigate = useNavigate({ from: '/problems/' })
  const [query, setQuery] = useState('')
  const difficulty = (search.difficulty ?? 'all') as Difficulty | 'all'
  const list = search.list ?? 'all'
  const status = (search.status ?? 'all') as Status | 'all'

  const setParam = (key: 'difficulty' | 'list' | 'status', value: string) => {
    navigate({ search: (prev) => ({ ...prev, [key]: value === 'all' ? undefined : value }), replace: true })
  }

  const now = Date.now()
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return manifest.problems.filter(
      (p) =>
        (difficulty === 'all' || p.difficulty === difficulty) &&
        (list === 'all' || p.lists.includes(list)) &&
        (status === 'all' || statusOf(progress[p.slug], now) === status) &&
        (!q || p.title.toLowerCase().includes(q) || p.tags.some((t) => t.includes(q))),
    )
  }, [query, difficulty, list, status, progress, now])

  const solvedTotal = manifest.problems.filter((p) => progress[p.slug]?.status === 'solved').length
  const filtering = filtered.length !== manifest.problems.length

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <header className="pt-10 pb-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Problems</h1>
        <p className="mt-1 text-graphite">
          {manifest.problems.length} problems across {manifest.patterns.length} patterns, covering NeetCode 150 and Striver's sheet. {solvedTotal} solved.
        </p>
      </header>

      <div className="sticky top-12 z-20 -mx-4 flex flex-wrap items-center gap-2 border-b border-rule bg-paper/95 px-4 py-3 backdrop-blur">
        <label className="relative min-w-48 flex-1">
          <span className="sr-only">Filter by title or tag</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title or tag"
            className="h-9 w-full rounded-md border border-rule bg-raised px-3 text-sm outline-none placeholder:text-faint focus:border-accent"
          />
        </label>
        <Segmented label="Difficulty" value={difficulty} onChange={(v) => setParam('difficulty', v)} options={DIFFS.map((d) => ({ id: d, label: d === 'all' ? 'All' : d }))} />
        <label>
          <span className="sr-only">List</span>
          <select value={list} onChange={(e) => setParam('list', e.target.value)} className="h-9 rounded-md border border-rule bg-raised px-2 text-sm">
            <option value="all">All lists</option>
            {Object.entries(LIST_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select value={status} onChange={(e) => setParam('status', e.target.value)} className="h-9 rounded-md border border-rule bg-raised px-2 text-sm">
            {STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filtering && (
        <p className="mt-4 text-sm text-graphite" role="status">
          Showing {filtered.length} of {manifest.problems.length}.
        </p>
      )}

      <div className="mt-6 space-y-10">
        {manifest.patterns.map((pattern) => {
          const all = manifest.problems.filter((p) => p.pattern === pattern.id)
          const rows = filtered.filter((p) => p.pattern === pattern.id)
          if (!rows.length) return null
          const solved = all.filter((p) => progress[p.slug]?.status === 'solved').length
          return (
            <section key={pattern.id} aria-labelledby={`h-${pattern.id}`}>
              <div className="flex items-end justify-between gap-4 border-b border-rule-strong pb-2">
                <div className="min-w-0">
                  <h2 id={`h-${pattern.id}`} className="text-lg font-bold tracking-tight">
                    <Link to="/problems/patterns/$id" params={{ id: pattern.id }} className="hover:text-accent">
                      {pattern.title}
                    </Link>
                  </h2>
                  <p className="truncate text-sm text-graphite">{pattern.summary}</p>
                </div>
                <div className="w-28 shrink-0 text-right text-sm tabular-nums text-graphite">
                  {solved}/{all.length}
                  <ProgressBar value={solved} total={all.length} className="mt-1" />
                </div>
              </div>
              <ul>
                {rows.map((p) => (
                  <li key={p.slug} className="border-b border-rule last:border-0">
                    <Link to="/problems/$slug" params={{ slug: p.slug }} className="group flex items-center gap-3 px-1 py-2.5 hover:bg-sunken">
                      <StatusSquare status={statusOf(progress[p.slug], now)} />
                      <span className="min-w-0 flex-1 truncate font-medium group-hover:text-accent">{p.title}</span>
                      <span className="hidden gap-1.5 md:flex">
                        {p.lists
                          .filter((l) => l !== 'extra')
                          .map((l) => (
                            <span key={l} className="rounded border border-rule px-1.5 text-xs leading-5 text-graphite">
                              {LIST_LABELS[l]}
                            </span>
                          ))}
                      </span>
                      <DifficultyText value={p.difficulty} className="w-16 text-right text-sm" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
        {filtered.length === 0 && (
          <p className="py-16 text-center text-graphite">No problems match these filters. Clear a filter to see more.</p>
        )}
      </div>
    </div>
  )
}
