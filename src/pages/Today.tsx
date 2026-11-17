import { Link, useNavigate } from '@tanstack/react-router'
import Board from '../components/Board'
import { Button, DifficultyText, StatusSquare, statusOf } from '../components/ui'
import { useDsaProgress, type ProblemRecord } from '../dsa/progress'
import { manifest, patternsById, problemsBySlug } from '../lib/content'
import { formatLongDate } from '../lib/dates'
import { dueCards, useQuizProgress } from '../lib/quiz'
import type { ProblemMeta } from '../lib/contentTypes'
import { startMock } from './mockSession'

const DAY = 86_400_000

function dayKey(t: number) {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

function streak(progress: Record<string, ProblemRecord>) {
  const days = new Set<string>()
  for (const r of Object.values(progress)) {
    for (const h of r.history ?? []) days.add(dayKey(h.at))
    if (r.lastSolvedAt) days.add(dayKey(r.lastSolvedAt))
  }
  let n = 0
  let t = Date.now()
  // Today not done yet doesn't break a streak that ran through yesterday.
  if (!days.has(dayKey(t))) t -= DAY
  while (days.has(dayKey(t))) {
    n++
    t -= DAY
  }
  return n
}

// Next problem: first unsolved in the earliest pattern that's started but not
// finished, otherwise the first unsolved problem in roadmap order.
function nextUp(progress: Record<string, ProblemRecord>): ProblemMeta | undefined {
  const unsolved = (p: ProblemMeta) => progress[p.slug]?.status !== 'solved'
  for (const pattern of manifest.patterns) {
    const ps = manifest.problems.filter((p) => p.pattern === pattern.id)
    const started = ps.some((p) => progress[p.slug])
    const open = ps.find(unsolved)
    if (started && open) return open
  }
  return manifest.problems.find(unsolved)
}

function ProblemRow({ p, record, note }: { p: ProblemMeta; record?: ProblemRecord; note?: string }) {
  return (
    <li>
      <Link to="/problems/$slug" params={{ slug: p.slug }} className="group flex items-center gap-3 rounded-md px-2 py-2 hover:bg-sunken">
        <StatusSquare status={statusOf(record)} />
        <span className="min-w-0 flex-1 truncate font-medium group-hover:text-accent">{p.title}</span>
        <span className="hidden text-sm text-graphite sm:inline">{note ?? patternsById.get(p.pattern)?.title}</span>
        <DifficultyText value={p.difficulty} className="w-16 text-right text-sm" />
      </Link>
    </li>
  )
}

export default function Today() {
  const progress = useDsaProgress()
  const quiz = useQuizProgress()
  const cardsDue = dueCards(quiz).length
  const navigate = useNavigate()
  const now = Date.now()
  const total = manifest.problems.length
  const solved = manifest.problems.filter((p) => progress[p.slug]?.status === 'solved').length

  const due = Object.entries(progress)
    .filter(([slug, r]) => r.dueAt && r.dueAt <= now && problemsBySlug.has(slug))
    .sort((a, b) => a[1].dueAt! - b[1].dueAt!)
  const nextReview = Object.values(progress)
    .map((r) => r.dueAt)
    .filter((d): d is number => !!d && d > now)
    .sort((a, b) => a - b)[0]
  const inProgress = Object.entries(progress)
    .filter(([slug, r]) => r.status === 'attempted' && problemsBySlug.has(slug))
    .sort((a, b) => b[1].lastActivityAt - a[1].lastActivityAt)
    .slice(0, 3)
  const next = nextUp(progress)
  const days = streak(progress)

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <section className="pt-10 pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {solved === 0 ? 'Start with one problem today.' : `${solved} of ${total} solved.`}
        </h1>
        <p className="mt-2 max-w-2xl text-graphite">
          {due.length > 0
            ? `${due.length} ${due.length === 1 ? 'problem is' : 'problems are'} due for review — clear those first, they're what you'd forget by interview day.`
            : nextReview
              ? `Nothing due for review. The next one comes up ${formatLongDate(nextReview)}.`
              : 'Solve a problem, rate how it went, and it will come back for review before you forget it.'}
          {days > 1 && ` ${days}-day streak.`}
        </p>
      </section>

      <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-8">
          {due.length > 0 && (
            <section aria-labelledby="due-h">
              <h2 id="due-h" className="mb-1 font-semibold">
                <span className="bg-mark px-1 text-mark-ink">Due for review</span>
              </h2>
              <ul>
                {due.slice(0, 8).map(([slug, r]) => (
                  <ProblemRow key={slug} p={problemsBySlug.get(slug)!} record={r} />
                ))}
              </ul>
            </section>
          )}

          {next && (
            <section aria-labelledby="next-h">
              <h2 id="next-h" className="mb-1 font-semibold">
                Up next
              </h2>
              <ul>
                <ProblemRow p={next} record={progress[next.slug]} />
              </ul>
            </section>
          )}

          {inProgress.length > 0 && (
            <section aria-labelledby="wip-h">
              <h2 id="wip-h" className="mb-1 font-semibold">
                Unfinished
              </h2>
              <ul>
                {inProgress.map(([slug, r]) => (
                  <ProblemRow key={slug} p={problemsBySlug.get(slug)!} record={r} note={r.attempts ? `${r.attempts} ${r.attempts === 1 ? 'submission' : 'submissions'}` : 'Not submitted yet'} />
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6 lg:border-l lg:border-rule lg:pl-8">
          <section>
            <h2 className="font-semibold">Mock interview</h2>
            <p className="mt-1 text-sm text-graphite">Two unseen problems, 45 minutes, no hints or pattern labels.</p>
            <div className="mt-3 flex gap-2">
              <Button
                variant="primary"
                onClick={() => {
                  startMock({ minutes: 45, count: 2, mix: 'medium' })
                  navigate({ to: '/mock/session' })
                }}
              >
                Start 45-minute mock
              </Button>
              <Link to="/mock" className="inline-flex h-9 items-center px-2 text-sm text-graphite hover:text-ink">
                Options
              </Link>
            </div>
          </section>
          <section>
            <h2 className="font-semibold">Flashcards</h2>
            <p className="mt-1 text-sm text-graphite">
              {cardsDue > 0 ? (
                <>
                  <span className="bg-mark px-1 text-mark-ink">{cardsDue} cards due</span> across your decks.
                </>
              ) : (
                'Nothing due. New cards are waiting in the frontend and Java decks.'
              )}
            </p>
            <Link to="/quiz" className="mt-2 inline-block text-sm text-accent underline underline-offset-4">
              {cardsDue > 0 ? 'Review now' : 'Study new cards'}
            </Link>
          </section>
          <section>
            <h2 className="font-semibold">Frontend</h2>
            <ul className="mt-1 text-sm">
              <li>
                <Link to="/frontend/js" className="block py-1 text-graphite hover:text-accent">
                  JS coding questions
                </Link>
              </li>
              <li>
                <Link to="/frontend/output" className="block py-1 text-graphite hover:text-accent">
                  What gets logged?
                </Link>
              </li>
              <li>
                <Link to="/frontend/mock" className="block py-1 text-graphite hover:text-accent">
                  45-minute phone screen
                </Link>
              </li>
              <li>
                <Link to="/frontend/questions" className="block py-1 text-graphite hover:text-accent">
                  Machine-coding questions
                </Link>
              </li>
              <li>
                <Link to="/frontend/primitives" className="block py-1 text-graphite hover:text-accent">
                  Primitives refresher
                </Link>
              </li>
              <li>
                <Link to="/read" className="block py-1 text-graphite hover:text-accent">
                  Cheat sheets and system design
                </Link>
              </li>
            </ul>
          </section>
        </aside>
      </div>

      <section aria-labelledby="board-h" className="mt-12">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="board-h" className="font-semibold">
            The board
          </h2>
          <ul className="flex flex-wrap gap-4 text-xs text-graphite" aria-label="Legend">
            <li className="flex items-center gap-1.5">
              <StatusSquare status="todo" /> Not started
            </li>
            <li className="flex items-center gap-1.5">
              <StatusSquare status="attempted" /> Attempted
            </li>
            <li className="flex items-center gap-1.5">
              <StatusSquare status="solved" /> Solved
            </li>
            <li className="flex items-center gap-1.5">
              <StatusSquare status="due" /> Due
            </li>
          </ul>
        </div>
        <div className="graph-paper -mx-4 rounded-lg border border-rule px-4 py-5 sm:mx-0 sm:px-6">
          <Board progress={progress} />
        </div>
      </section>
    </div>
  )
}
