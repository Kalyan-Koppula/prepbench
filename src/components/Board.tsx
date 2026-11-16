import { Link } from '@tanstack/react-router'
import { manifest, problemsInPattern } from '../lib/content'
import type { ProblemRecord } from '../dsa/progress'
import { cx, statusOf, type Status } from './ui'

const cellClass: Record<Status, string> = {
  todo: 'border border-rule-strong bg-raised hover:border-accent',
  attempted: 'border border-accent bg-accent-soft',
  solved: 'bg-accent',
  due: 'bg-mark ring-1 ring-mark-ink/25',
}

// Every problem as one square, one row per pattern. Cells are 14px with a 6px
// gap so the board sits exactly on the 20px graph-paper grid behind it.
export default function Board({ progress }: { progress: Record<string, ProblemRecord> }) {
  const now = Date.now()
  return (
    <div className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
      {manifest.patterns.map((pattern) => {
        const problems = problemsInPattern(pattern.id)
        const solved = problems.filter((p) => progress[p.slug]?.status === 'solved').length
        return (
          <div key={pattern.id} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3 text-sm leading-5">
              <Link to="/problems/patterns/$id" params={{ id: pattern.id }} className="truncate font-medium text-ink hover:text-accent">
                {pattern.title}
              </Link>
              <span className="shrink-0 tabular-nums text-graphite">
                {solved}/{problems.length}
              </span>
            </div>
            <ul className="mt-1.5 flex flex-wrap gap-[6px]" aria-label={`${pattern.title} problems`}>
              {problems.map((p) => {
                const status = statusOf(progress[p.slug], now)
                return (
                  <li key={p.slug}>
                    <Link
                      to="/problems/$slug"
                      params={{ slug: p.slug }}
                      title={`${p.title} · ${p.difficulty}`}
                      aria-label={`${p.title}, ${p.difficulty}, ${status === 'todo' ? 'not started' : status}`}
                      className={cx('block size-[14px] rounded-[2px] transition-colors', cellClass[status])}
                    />
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
