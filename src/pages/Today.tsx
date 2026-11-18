import { Party } from '../items/QuestMap'
import { Link } from '@tanstack/react-router'
import Board from '../components/Board'
import { StatusSquare } from '../components/ui'
import { BadgeGrid, GoalMeter, Heatmap, LevelMeter, QuestList, ReadinessMeters, useBadges, useWeeklyQuests } from '../items/gamify'
import { ContinueRow, useContinue } from '../items/hub'
import { ItemLink } from '../items/ItemNav'
import { dueKeys } from '../items/nav'
import { planNext, planProgress, SECTION_HUB } from '../items/plans'
import { getItem, KIND_LABEL, type Item } from '../items/registry'
import { useReviews } from '../items/review'
import { useItemStatus } from '../items/status'
import { manifest } from '../lib/content'
import { useStats } from '../lib/events'
import { dueCards, useQuizProgress } from '../lib/quiz'

const SECTIONS = ['dsa', 'frontend', 'java'] as const
const DEFAULT_PLAN: Record<(typeof SECTIONS)[number], string> = {
  dsa: 'dsa-essentials-75',
  frontend: manifest.plans.find((p) => p.section === 'frontend' && p.kind === 'plan')?.id ?? '',
  java: 'java-four-weeks',
}

function Panel({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

// Active plans: ones you've started and not finished, else the default path
// per section so a fresh account still has a "start here".
function usePlansToday() {
  const statusOf = useItemStatus()
  return SECTIONS.flatMap((section) => {
    const plans = manifest.plans.filter((p) => p.section === section && p.kind !== 'worksheet')
    const started = plans
      .map((p) => ({ p, ...planProgress(p, statusOf) }))
      .filter((x) => x.done > 0 && x.done < x.total)
      .sort((a, b) => b.done / b.total - a.done / a.total)
    const pick = started[0]?.p ?? plans.find((p) => p.id === DEFAULT_PLAN[section]) ?? plans[0]
    if (!pick) return []
    const { done, total } = planProgress(pick, statusOf)
    const next = planNext(pick, statusOf)
    return next.item ? [{ plan: pick, done, total, next, section }] : []
  })
}

export default function Today() {
  const stats = useStats()
  const reviews = useReviews()
  const quiz = useQuizProgress()
  const cont = useContinue()
  const plans = usePlansToday()
  const quests = useWeeklyQuests(stats)
  const badges = useBadges(stats)
  const due = dueKeys(reviews)
    .map(getItem)
    .filter((i): i is Item => !!i)
  const cardsDue = dueCards(quiz).length
  const recent = SECTIONS.map((s) => ({ s, e: cont[s] }))
    .filter((x) => x.e && getItem(x.e.key))
    .sort((a, b) => b.e!.at - a.e!.at)

  const left = stats ? Math.max(0, stats.goal - stats.today.items) : null
  const headline = due.length ? `${due.length} ${due.length === 1 ? 'review' : 'reviews'} due.` : left === 0 ? 'Daily goal done.' : left !== null ? `${left} to go today.` : 'Today'
  const earned = badges.filter((b) => b.earned).length

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <section className="pt-10 pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{headline}</h1>
        <p className="mt-2 max-w-2xl text-graphite">
          {due.length
            ? "Clear reviews first: they're what you'd forget by interview day, and each one counts toward today's goal."
            : 'Solve, review or finish a deck session. Every solved item comes back for review before you forget it.'}
          {stats && stats.streak.current > 1 && ` ${stats.streak.current}-day streak.`}
        </p>
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-10">
          <div className="lg:hidden">
            <GoalMeter stats={stats} />
          </div>
          {(due.length > 0 || cardsDue > 0) && (
            <Panel
              title="Due for review"
              action={
                <Link to="/review" className="text-sm text-graphite hover:text-ink">
                  See all
                </Link>
              }
            >
              <div className="rounded-lg border border-mark bg-raised p-4">
                {due.length > 0 && (
                  <ul className="mb-3">
                    {due.slice(0, 4).map((i) => (
                      <li key={i.key}>
                        <ItemLink item={i} search={{ from: 'review' }} className="group flex items-center gap-3 py-1.5">
                          <StatusSquare status="due" />
                          <span className="min-w-0 flex-1 truncate font-medium group-hover:text-accent">{i.title}</span>
                          <span className="shrink-0 text-xs text-graphite">{KIND_LABEL[i.kind]}</span>
                        </ItemLink>
                      </li>
                    ))}
                    {due.length > 4 && <li className="py-1 text-sm text-graphite">and {due.length - 4} more</li>}
                  </ul>
                )}
                <div className="flex flex-wrap gap-2">
                  {due.length > 0 && (
                    <ItemLink item={due[0]} search={{ from: 'review' }} className="inline-flex h-9 items-center rounded-md bg-mark px-4 text-sm font-semibold text-mark-ink hover:brightness-95">
                      Start review
                    </ItemLink>
                  )}
                  {cardsDue > 0 && (
                    <Link to="/quiz" className="inline-flex h-9 items-center rounded-md border border-rule bg-paper px-4 text-sm font-medium hover:border-rule-strong">
                      {cardsDue} flashcards due
                    </Link>
                  )}
                </div>
              </div>
            </Panel>
          )}

          {recent.length > 0 && (
            <Panel title="Continue">
              <ul className="space-y-2">
                {recent.map(({ s, e }) => (
                  <li key={s}>
                    <ContinueRow entry={e!} label={SECTION_HUB[s].label} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel title="Your party">
            <Party />
          </Panel>

          <Panel title="Your paths">
            <ul className="grid gap-3 sm:grid-cols-3">
              {plans.map(({ plan, done, total, next, section }) => (
                <li key={plan.id} className="flex min-w-0 flex-col rounded-lg border border-rule bg-raised p-3">
                  <span className="text-xs text-faint">{SECTION_HUB[section].label}</span>
                  <Link to="/plans/$id" params={{ id: plan.id }} className="truncate font-bold tracking-tight hover:text-accent">
                    {plan.title}
                  </Link>
                  <span className="mt-1 text-xs tabular-nums text-graphite">
                    {done}/{total} · {next.day?.title}
                  </span>
                  {next.item && (
                    <ItemLink item={next.item} search={{ from: `plan:${plan.id}` }} className="mt-auto truncate pt-2 text-sm font-medium text-accent">
                      {next.item.title} ›
                    </ItemLink>
                  )}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="This week's quests">
            <QuestList quests={quests} />
          </Panel>
        </div>

        <aside className="space-y-8 lg:border-l lg:border-rule lg:pl-8">
          <div className="hidden lg:block">
            <GoalMeter stats={stats} />
          </div>
          <LevelMeter stats={stats} />
          <section aria-label="Activity">
            <h2 className="mb-2 text-sm font-semibold">Activity</h2>
            <Heatmap stats={stats} />
          </section>
          <section aria-label="Readiness">
            <h2 className="mb-2 text-sm font-semibold">Interview readiness</h2>
            <ReadinessMeters />
          </section>
          <section aria-label="Badges">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-sm font-semibold">Badges</h2>
              <Link to="/account" hash="badges" className="text-xs text-graphite hover:text-ink">
                {earned}/{badges.length}
              </Link>
            </div>
            <BadgeGrid badges={badges} compact />
          </section>
        </aside>
      </div>

      <section aria-labelledby="board-h" className="mt-12">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="board-h" className="font-semibold">
            <Link to="/dsa" className="hover:text-accent">
              The DSA board
            </Link>
          </h2>
          <ul className="flex flex-wrap gap-4 text-xs text-graphite" aria-label="Legend">
            {(['new', 'attempted', 'solved', 'mastered', 'due'] as const).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <StatusSquare status={s} /> {s === 'new' ? 'Not started' : s[0].toUpperCase() + s.slice(1)}
              </li>
            ))}
          </ul>
        </div>
        <div className="graph-paper -mx-4 rounded-lg border border-rule px-4 py-5 sm:mx-0 sm:px-6">
          <Board />
        </div>
      </section>
    </div>
  )
}
