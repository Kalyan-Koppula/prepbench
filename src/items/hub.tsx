import { Link } from '@tanstack/react-router'
import { cx, ProgressBar, StatusSquare } from '../components/ui'
import type { PlanSection } from '../lib/contentTypes'
import { useClientValue } from '../lib/useClientValue'
import { ItemLink, readContinue, type ContinueEntry } from './ItemNav'
import { contextLabel, parseFrom } from './nav'
import { planNext, planProgress, plansOf } from './plans'
import { getItem, KIND_LABEL, type Section } from './registry'
import { STATUS_LABEL, useItemStatus } from './status'

const EMPTY: Record<string, ContinueEntry> = {}
let cachedRaw: string | null = null
let cached: Record<string, ContinueEntry> = EMPTY
// useSyncExternalStore needs a stable snapshot between renders.
function snapshot() {
  let raw: string | null = null
  try {
    raw = localStorage.getItem('prepbench-continue')
  } catch {
    // ignore
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw
    cached = readContinue()
  }
  return cached
}

export function useContinue() {
  return useClientValue(snapshot, EMPTY)
}

// "Pick up where you left off": the last item opened in a section, with the
// list or plan it was opened from, so Next keeps walking the same sequence.
export function ContinueRow({ entry, label }: { entry: ContinueEntry; label?: string }) {
  const statusOf = useItemStatus()
  const item = getItem(entry.key)
  if (!item) return null
  const status = statusOf(item)
  const ctx = contextLabel(parseFrom(entry.search.from, item), entry.search)
  return (
    <ItemLink item={item} search={entry.search} className="group flex items-center gap-3 rounded-md border border-rule bg-raised px-3 py-2.5 hover:border-accent">
      <StatusSquare status={status} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium group-hover:text-accent">{item.title}</p>
        <p className="truncate text-xs text-graphite">
          {[label, ctx.startsWith(KIND_LABEL[item.kind]) || ctx.startsWith(label ?? '\0') ? null : KIND_LABEL[item.kind], ctx, STATUS_LABEL[status]].filter(Boolean).join(' · ')}
        </p>
      </div>
      <span className="shrink-0 text-sm font-semibold text-accent">Resume</span>
    </ItemLink>
  )
}

export function ContinueCard({ section }: { section: Section }) {
  const entry = useContinue()[section]
  if (!entry || !getItem(entry.key)) return null
  return (
    <section aria-labelledby={`cont-${section}`} className="mb-10">
      <h2 id={`cont-${section}`} className="mb-2 font-semibold">
        Continue
      </h2>
      <ContinueRow entry={entry} />
    </section>
  )
}

export function PlanCards({ section, kinds = ['plan', 'list'], title = 'Paths' }: { section: PlanSection; kinds?: string[]; title?: string }) {
  const statusOf = useItemStatus()
  const plans = plansOf(section).filter((p) => kinds.includes(p.kind))
  if (!plans.length) return null
  return (
    <section aria-labelledby={`paths-${section}-${title}`} className="mb-12">
      <h2 id={`paths-${section}-${title}`} className="mb-3 font-semibold">
        {title}
      </h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {plans.map((p) => {
          const { done, total } = planProgress(p, statusOf)
          const next = planNext(p, statusOf)
          return (
            <li key={p.id} className="flex flex-col rounded-lg border border-rule bg-raised p-4">
              <Link to="/plans/$id" params={{ id: p.id }} className="font-bold tracking-tight hover:text-accent">
                {p.title}
              </Link>
              <span className="mt-0.5 line-clamp-2 text-sm text-graphite">{p.summary}</span>
              <span className="mt-3 flex items-center gap-3 text-sm tabular-nums text-graphite">
                {done}/{total}
                <ProgressBar value={done} total={total} className="flex-1" />
              </span>
              {next.item && (
                <ItemLink item={next.item} search={{ from: `plan:${p.id}` }} className={cx('mt-2 truncate text-sm', done ? 'text-accent' : 'text-graphite')}>
                  {done ? 'Next' : 'Start'}: {next.item.title} ›
                </ItemLink>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
