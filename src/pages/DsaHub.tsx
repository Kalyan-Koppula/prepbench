import { QuestMap } from '../items/QuestMap'
import { Link, useNavigate } from '@tanstack/react-router'
import Board from '../components/Board'
import { Button, ProgressBar } from '../components/ui'
import { MockTrend } from '../items/gamify'
import { ContinueCard, PlanCards } from '../items/hub'
import { MasteryBadge, useMastery } from '../items/mastery'
import { isDone, useItemStatus } from '../items/status'
import { collectionsById } from '../items/registry'
import { manifest } from '../lib/content'
import { useStats } from '../lib/events'
import { startMock } from './mockSession'

export default function DsaHub() {
  const stats = useStats()
  const statusOf = useItemStatus()
  const mastery = useMastery()
  const navigate = useNavigate()
  const solved = manifest.problems.filter((p) => isDone(statusOf(`dsa:${p.slug}`))).length

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <header className="pt-10 pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">DSA</h1>
        <p className="mt-1 max-w-2xl text-graphite">
          {manifest.problems.length} problems across {manifest.patterns.length} patterns, in JavaScript or TypeScript, graded in your browser. Pick a path, or work a pattern until its badge turns gold.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm tabular-nums text-graphite">
          {solved}/{manifest.problems.length} solved
          <ProgressBar value={solved} total={manifest.problems.length} className="w-48" />
          <Link to="/problems" className="ml-2 text-accent underline underline-offset-4">
            All problems
          </Link>
        </div>
      </header>

      <QuestMap quest="dsa" />
      <ContinueCard section="dsa" />
      <PlanCards section="dsa" />

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-labelledby="pat-h" className="min-w-0">
          <h2 id="pat-h" className="mb-3 font-semibold">
            Patterns
          </h2>
          <div className="graph-paper -mx-4 rounded-lg border border-rule px-4 py-5 sm:mx-0 sm:px-6">
            <Board />
          </div>
          <ul className="mt-6 grid gap-x-8 sm:grid-cols-2">
            {manifest.patterns.map((p) => {
              const m = mastery(`pattern:${p.id}`)
              return (
                <li key={p.id} className="border-b border-rule">
                  <div className="flex items-center gap-2 py-2">
                    <Link to="/problems/patterns/$id" params={{ id: p.id }} className="min-w-0 flex-1 truncate font-medium hover:text-accent">
                      {collectionsById.get(`pattern:${p.id}`)?.title ?? p.title}
                    </Link>
                    <MasteryBadge tier={m.tier} withLabel />
                    <span className="w-12 shrink-0 text-right text-sm tabular-nums text-graphite">
                      {m.solved}/{m.total}
                    </span>
                  </div>
                  {m.nextTier && <p className="-mt-1 pb-2 text-xs text-faint">{`${m.nextTier.tier[0].toUpperCase()}${m.nextTier.tier.slice(1)}: ${m.nextTier.hint.toLowerCase()}`}</p>}
                </li>
              )
            })}
          </ul>
        </section>

        <aside className="space-y-8">
          <section aria-labelledby="mock-h">
            <h2 id="mock-h" className="font-semibold">
              Mock interview
            </h2>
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
            <div className="mt-4">
              <MockTrend stats={stats} kind="mock:dsa" />
            </div>
          </section>
          <section>
            <h2 className="font-semibold">Mastery</h2>
            <p className="mt-1 text-sm text-graphite">
              Bronze at 30% solved. Silver at 60% with a Hard and reviews kept up. Gold at 90% with half of them mastered (three successful reviews) and nothing overdue.
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}
