import { Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { cx, DifficultyText, ProgressBar, StatusSquare, type Status } from '../components/ui'
import type { Difficulty, FeCategory, Frequency } from '../lib/contentTypes'
import { FrequencyLabel } from './FeLayout'
import { feKey, useFeProgress, type FeKind } from './progress'

interface Row {
  slug: string
  title: string
  difficulty: Difficulty
  frequency: Frequency
  category?: string
}

const ROUTES = {
  js: '/frontend/js/$slug',
  output: '/frontend/output/$slug',
  hook: '/frontend/hooks/$slug',
  type: '/frontend/types/$slug',
} as const

export function feStatus(record: { status: string } | undefined): Status {
  return !record ? 'todo' : record.status === 'solved' ? 'solved' : 'attempted'
}

function Chip<T extends string>({ value, current, onChange, children }: { value: T; current: T; onChange: (v: T) => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={current === value} onClick={() => onChange(value)} className={cx('rounded-md px-2.5 py-1 text-[13px]', current === value ? 'bg-sunken font-semibold text-ink' : 'text-graphite hover:text-ink')}>
      {children}
    </button>
  )
}

export function FeList({ kind, title, intro, rows, categories }: { kind: Exclude<FeKind, 'read'>; title: string; intro: string; rows: Row[]; categories?: FeCategory[] }) {
  const progress = useFeProgress()
  const [difficulty, setDifficulty] = useState<'all' | Difficulty>('all')
  const [often, setOften] = useState<'all' | 'high'>('all')
  const [status, setStatus] = useState<'all' | Status>('all')
  const solved = rows.filter((r) => progress[feKey(kind, r.slug)]?.status === 'solved').length

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          (difficulty === 'all' || r.difficulty === difficulty) &&
          (often === 'all' || r.frequency === 'high') &&
          (status === 'all' || feStatus(progress[feKey(kind, r.slug)]) === status),
      ),
    [rows, difficulty, often, status, progress, kind],
  )
  const groups = categories ? categories.map((c) => ({ c, items: filtered.filter((r) => r.category === c.id) })) : [{ c: null, items: filtered }]

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20">
      <header className="pt-10 pb-6">
        <Link to="/frontend" className="text-sm text-graphite hover:text-ink">
          Frontend
        </Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-1 max-w-2xl text-graphite">{intro}</p>
        <div className="mt-3 flex items-center gap-3 text-sm tabular-nums text-graphite">
          {solved}/{rows.length} solved
          <ProgressBar value={solved} total={rows.length} className="w-40" />
        </div>
      </header>
      <div className="sticky top-12 z-20 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-rule bg-paper/95 px-4 py-2 backdrop-blur">
        <div className="flex" role="group" aria-label="Difficulty">
          {(['all', 'Easy', 'Medium', 'Hard'] as const).map((d) => (
            <Chip key={d} value={d} current={difficulty} onChange={setDifficulty}>
              {d === 'all' ? 'All' : d}
            </Chip>
          ))}
        </div>
        <div className="flex" role="group" aria-label="Frequency">
          <Chip value="all" current={often} onChange={setOften}>
            Everything
          </Chip>
          <Chip value="high" current={often} onChange={setOften}>
            Asked often
          </Chip>
        </div>
        <label>
          <span className="sr-only">Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="h-8 rounded-md border border-rule bg-raised px-2 text-sm">
            <option value="all">Any status</option>
            <option value="todo">Not started</option>
            <option value="attempted">Attempted</option>
            <option value="solved">Solved</option>
          </select>
        </label>
      </div>
      <div className="mt-6 space-y-10">
        {groups.map(({ c, items }) => {
          if (!items.length) return null
          const all = c ? rows.filter((r) => r.category === c.id) : rows
          const done = all.filter((r) => progress[feKey(kind, r.slug)]?.status === 'solved').length
          return (
            <section key={c?.id ?? 'all'} aria-label={c?.title ?? title}>
              {c && (
                <div className="flex items-end justify-between gap-4 border-b border-rule-strong pb-2">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold tracking-tight">{c.title}</h2>
                    <p className="text-sm text-graphite">{c.summary}</p>
                  </div>
                  <div className="w-24 shrink-0 text-right text-sm tabular-nums text-graphite">
                    {done}/{all.length}
                    <ProgressBar value={done} total={all.length} className="mt-1" />
                  </div>
                </div>
              )}
              <ul>
                {items.map((r) => (
                  <li key={r.slug} className="border-b border-rule last:border-0">
                    <Link to={ROUTES[kind]} params={{ slug: r.slug }} className="group flex items-center gap-3 px-1 py-2.5 hover:bg-sunken">
                      <StatusSquare status={feStatus(progress[feKey(kind, r.slug)])} />
                      <span className="min-w-0 flex-1 truncate font-medium group-hover:text-accent">{r.title}</span>
                      <FrequencyLabel value={r.frequency} />
                      <DifficultyText value={r.difficulty} className="w-16 text-right text-sm" />
                    </Link>
                  </li>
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
