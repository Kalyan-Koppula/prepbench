import { Link, Navigate, useNavigate } from '@tanstack/react-router'
import { useClientValue } from '../lib/useClientValue'
import { useEffect, useState } from 'react'
import { Button, cx, DifficultyText, Spinner } from '../components/ui'
import Workspace from '../dsa/Workspace'
import { fullOnly, LIST_LABELS, loadProblem, problemsBySlug } from '../lib/content'
import { formatShortDate } from '../lib/dates'
import type { ProblemData } from '../lib/contentTypes'
import { clearMock, endMock, markMockSolved, mockHistory, setMockIndex, startMock, useMockSession, type Mix, type MockSession } from './mockSession'
import { confirmDialog } from '../lib/dialog'

// Mock sessions pick problems on the client, so the problem is loaded here
// rather than by a route loader.
function useProblem(slug: string) {
  const [state, setState] = useState<{ slug: string; data: ProblemData | null } | null>(null)
  useEffect(() => {
    let live = true
    fullOnly(loadProblem(slug)).then((data) => live && setState({ slug, data }))
    return () => {
      live = false
    }
  }, [slug])
  return state?.slug === slug ? state : null
}

const EMPTY_HISTORY: MockSession[] = []

const LENGTHS = [
  { minutes: 25, count: 1, label: '25 minutes, 1 problem' },
  { minutes: 45, count: 2, label: '45 minutes, 2 problems' },
  { minutes: 60, count: 2, label: '60 minutes, 2 problems' },
]
const MIX_LABELS: Record<Mix, string> = {
  'easy-medium': 'Easy, then medium',
  medium: 'Two mediums',
  'medium-hard': 'Medium, then hard',
}

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cx('rounded-md border px-3 py-2 text-left text-sm', selected ? 'border-accent bg-accent-soft font-semibold' : 'border-rule bg-raised hover:border-rule-strong')}
    >
      {children}
    </button>
  )
}

export function MockSetup() {
  const navigate = useNavigate()
  const session = useMockSession()
  const [length, setLength] = useState(1)
  const [mix, setMix] = useState<Mix>('medium')
  const [list, setList] = useState('all')
  const history = useClientValue(mockHistory, EMPTY_HISTORY)
  const active = session && !session.endedAt

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20">
      <header className="pt-10 pb-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Mock interview</h1>
        <p className="mt-1 text-graphite">
          The clock runs and problems are picked for you. Pattern labels, hints and editorials stay hidden. Talk through your approach in the Notes tab before you code.
        </p>
      </header>

      {active && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-mark bg-raised p-4">
          <p className="text-sm">You have a mock interview in progress.</p>
          <div className="flex gap-2">
            <Button size="sm" variant="primary" onClick={() => navigate({ to: '/mock/session' })}>
              Resume
            </Button>
            <Button size="sm" onClick={() => clearMock()}>
              Discard
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-6">
        <fieldset>
          <legend className="mb-2 font-semibold">Length</legend>
          <div role="radiogroup" className="grid gap-2 sm:grid-cols-3">
            {LENGTHS.map((l, i) => (
              <Choice key={l.label} selected={length === i} onClick={() => setLength(i)}>
                {l.label}
              </Choice>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-semibold">Difficulty</legend>
          <div role="radiogroup" className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(MIX_LABELS) as Mix[]).map((m) => (
              <Choice key={m} selected={mix === m} onClick={() => setMix(m)}>
                {MIX_LABELS[m]}
              </Choice>
            ))}
          </div>
        </fieldset>
        <label className="block">
          <span className="mb-2 block font-semibold">Pick from</span>
          <select value={list} onChange={(e) => setList(e.target.value)} className="h-9 rounded-md border border-rule bg-raised px-2 text-sm">
            <option value="all">All problems</option>
            {Object.entries(LIST_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="primary"
          onClick={() => {
            const l = LENGTHS[length]
            startMock({ minutes: l.minutes, count: l.count, mix: l.count === 1 && mix === 'medium-hard' ? 'medium' : mix, list: list === 'all' ? undefined : list })
            navigate({ to: '/mock/session' })
          }}
        >
          Start the clock
        </Button>
      </div>

      {history.length > 0 && (
        <section className="mt-14" aria-labelledby="hist-h">
          <h2 id="hist-h" className="mb-2 font-semibold">
            Past mocks
          </h2>
          <ul className="divide-y divide-rule border-y border-rule text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                <span className="w-28 text-graphite">{formatShortDate(h.startedAt)}</span>
                <span className="font-medium">
                  {h.solved.length}/{h.slugs.length} solved
                </span>
                <span className="text-graphite">{Math.round(((h.endedAt ?? h.startedAt) - h.startedAt) / 60000)} of {h.minutes} min</span>
                <span className="min-w-0 flex-1 truncate text-graphite">{h.slugs.map((s) => problemsBySlug.get(s)?.title).join(', ')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Countdown({ endsAt, onExpire }: { endsAt: number; onExpire: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const left = Math.max(0, endsAt - now)
  useEffect(() => {
    if (left === 0) onExpire()
  }, [left, onExpire])
  const m = Math.floor(left / 60000)
  const s = Math.floor((left % 60000) / 1000)
  return (
    <span className={cx('font-mono text-sm tabular-nums', left < 5 * 60000 ? 'rounded bg-mark px-1.5 text-mark-ink' : 'text-ink')} role="timer" aria-label={`${m} minutes left`}>
      {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
    </span>
  )
}

export function MockSessionPage() {
  const session = useMockSession()
  const slug = session ? session.slugs[session.index] : ''
  const problem = useProblem(slug)

  if (!session) return <Navigate to="/mock" replace />
  if (session.endedAt) return <MockSummary />
  if (!problem) return <Spinner label="Loading problem" />
  if (!problem.data) return <Navigate to="/mock" replace />

  const endsAt = session.startedAt + session.minutes * 60_000
  const banner = (
    <div className="flex h-11 shrink-0 items-center gap-3 border-b border-rule bg-raised px-4 text-sm">
      <span className="font-semibold">Mock interview</span>
      <nav className="flex gap-1" aria-label="Mock problems">
        {session.slugs.map((s, i) => (
          <button
            key={s}
            type="button"
            onClick={() => setMockIndex(i)}
            aria-current={i === session.index}
            className={cx('h-7 rounded-md px-2.5', i === session.index ? 'bg-sunken font-semibold' : 'text-graphite hover:bg-sunken')}
          >
            Problem {i + 1}
            {session.solved.includes(s) && <span className="ml-1.5 inline-block size-2 rounded-[2px] bg-accent" aria-label="solved" />}
          </button>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-3">
        <Countdown endsAt={endsAt} onExpire={endMock} />
        <Button
          size="sm"
          onClick={() => {
            void confirmDialog({ title: 'End the interview now?', body: 'Your answers so far are scored.', confirmLabel: 'End interview' }).then((ok) => ok && endMock())
          }}
        >
          End interview
        </Button>
      </div>
    </div>
  )
  return <Workspace key={slug} problem={problem.data} mock banner={banner} onAccepted={markMockSolved} />
}

function MockSummary() {
  const session = useMockSession()
  const navigate = useNavigate()
  if (!session) return <Navigate to="/mock" replace />
  const used = Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 60000)
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-extrabold tracking-tight">
        {session.solved.length === session.slugs.length ? 'All solved.' : `${session.solved.length} of ${session.slugs.length} solved.`}
      </h1>
      <p className="mt-1 text-graphite">
        You used {used} of {session.minutes} minutes. Read the editorials now, while the problems are fresh.
      </p>
      <ul className="mt-8 divide-y divide-rule border-y border-rule">
        {session.slugs.map((s) => {
          const p = problemsBySlug.get(s)
          if (!p) return null
          return (
            <li key={s} className="flex items-center gap-3 py-3">
              <span className={cx('size-3 rounded-[2px]', session.solved.includes(s) ? 'bg-accent' : 'border border-rule-strong')} aria-hidden />
              <Link to="/problems/$slug" params={{ slug: s }} className="min-w-0 flex-1 truncate font-medium hover:text-accent">
                {p.title}
              </Link>
              <DifficultyText value={p.difficulty} className="text-sm" />
            </li>
          )
        })}
      </ul>
      <div className="mt-8 flex gap-2">
        <Button
          variant="primary"
          onClick={() => {
            clearMock()
            navigate({ to: '/mock' })
          }}
        >
          Start another
        </Button>
        <Button
          onClick={() => {
            clearMock()
            navigate({ to: '/' })
          }}
        >
          Back to today
        </Button>
      </div>
    </div>
  )
}
