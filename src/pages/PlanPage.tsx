import { Link } from '@tanstack/react-router'
import { cx, ProgressBar, StatusSquare } from '../components/ui'
import { markRead } from '../fe/progress'
import { ItemLink } from '../items/ItemNav'
import { planDays, planNext, planProgress, SECTION_HUB } from '../items/plans'
import { KIND_LABEL } from '../items/registry'
import { isDone, STATUS_LABEL, useItemStatus } from '../items/status'
import type { Plan } from '../lib/contentTypes'

export default function PlanPage({ plan }: { plan: Plan }) {
  const statusOf = useItemStatus()
  const { done, total } = planProgress(plan, statusOf)
  const next = planNext(plan, statusOf)
  const hub = SECTION_HUB[plan.section]
  const search = { from: `plan:${plan.id}` }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24">
      <header className="pt-10 pb-6">
        <Link to={hub.to} className="text-sm text-graphite hover:text-ink">
          {hub.label}
        </Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{plan.title}</h1>
        <p className="mt-1 text-graphite">{plan.summary}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm tabular-nums text-graphite">
          {done}/{total} done
          <ProgressBar value={done} total={total} className="w-48" />
          {next.item && (
            <ItemLink item={next.item} search={search} className="ml-auto rounded-md bg-ink px-3 py-1.5 text-sm font-semibold text-paper hover:bg-accent">
              Continue: {next.item.title}
            </ItemLink>
          )}
        </div>
      </header>
      {plan.introHtml.trim() && <div className="prose mb-8" dangerouslySetInnerHTML={{ __html: plan.introHtml }} />}
      <ol className="space-y-8">
        {planDays(plan).map((day, si) => {
          const dayDone = day.items.filter((i) => isDone(statusOf(i)) || statusOf(i) === 'due').length
          const current = si === next.dayIndex
          return (
            <li key={si} id={`day-${si + 1}`} aria-labelledby={`s-${si}`} className={cx('scroll-mt-20', current && 'rounded-lg border border-mark bg-raised p-4')}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 id={`s-${si}`} className="font-bold tracking-tight">
                  {day.title}
                  {current && <span className="ml-2 bg-mark px-1 text-xs font-medium text-mark-ink">Up next</span>}
                </h2>
                <span className="shrink-0 text-sm tabular-nums text-graphite">
                  {dayDone}/{day.items.length}
                </span>
              </div>
              <ul className="mt-2">
                {day.items.map((item) => {
                  const status = statusOf(item)
                  const finished = isDone(status)
                  return (
                    <li key={item.key} className="flex items-center gap-3 border-b border-rule py-2 last:border-0">
                      {item.kind === 'article' ? (
                        <button type="button" onClick={() => markRead(item.slug, !finished)} aria-label={finished ? `Mark ${item.title} as unread` : `Mark ${item.title} as read`} className="shrink-0">
                          <StatusSquare status={status} />
                        </button>
                      ) : (
                        <span title={STATUS_LABEL[status]} className="shrink-0">
                          <StatusSquare status={status} />
                        </span>
                      )}
                      <span className="w-24 shrink-0 text-xs text-faint">{KIND_LABEL[item.kind]}</span>
                      <ItemLink item={item} search={search} className={cx('min-w-0 flex-1 truncate hover:text-accent', finished && 'text-graphite')}>
                        {item.title}
                      </ItemLink>
                      {status === 'due' && <span className="shrink-0 bg-mark px-1 text-xs text-mark-ink">Review due</span>}
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
