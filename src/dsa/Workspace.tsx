import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ClientOnly, Link } from '@tanstack/react-router'
import Split from '../components/Split'
import { Button, cx, DifficultyText, Kbd, Spinner } from '../components/ui'
import { LIST_LABELS, patternsById } from '../lib/content'
import type { ProblemData } from '../lib/contentTypes'
import { formatValue, type ClassTest, type FunctionTest, type TestCase } from './harness'
import {
  getRecord,
  markHint,
  markRevealed,
  rateSolve,
  recordSubmit,
  REVIEW_LADDER,
  saveCode,
  saveNotes,
  useDsaProgress,
  type Lang,
  type Rating,
} from './progress'
import { runInWorker, type RunHandle } from './runner'
import type { CaseResult } from './runnerTypes'

const CodeEditor = lazy(() => import('./CodeEditor'))

const LANG_KEY = 'prepbench-lang'
const LANG_LABEL: Record<Lang, string> = { js: 'JavaScript', ts: 'TypeScript' }

function preferredLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'ts' ? 'ts' : 'js'
  } catch {
    return 'js'
  }
}

function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
    () => true,
  )
}

function formatClock(ms: number) {
  const s = Math.floor(ms / 1000)
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// ---------- Test case editing ----------

// Each case is edited as one JSON string per field: one per param for
// function problems; `ops` and `args` for class problems.
type CaseFields = string[]

function toFields(problem: ProblemData, t: TestCase): CaseFields {
  if (problem.spec.kind === 'class') {
    const c = t as ClassTest
    return [JSON.stringify(c.ops), JSON.stringify(c.args)]
  }
  return (t as FunctionTest).args.map((a) => JSON.stringify(a))
}

function fieldLabels(problem: ProblemData): string[] {
  return problem.spec.kind === 'class' ? ['operations', 'arguments'] : problem.spec.params.map((p) => p.name)
}

function parseFields(problem: ProblemData, fields: CaseFields): TestCase {
  const values = fields.map((f, i) => {
    try {
      return JSON.parse(f)
    } catch {
      throw new Error(`${fieldLabels(problem)[i]} is not valid JSON`)
    }
  })
  if (problem.spec.kind === 'class') {
    const [ops, args] = values
    if (!Array.isArray(ops) || !Array.isArray(args) || ops.length !== args.length) throw new Error('operations and arguments must be arrays of the same length')
    return { ops, args }
  }
  return { args: values }
}

// ---------- Statement pane ----------

type LeftTab = 'problem' | 'editorial' | 'notes'

function Hints({ problem }: { problem: ProblemData }) {
  const [shown, setShown] = useState(0)
  useEffect(() => setShown(getRecord(problem.slug)?.hintsUsed ?? 0), [problem.slug])
  if (!problem.hints.length) return null
  return (
    <section className="mt-8 border-t border-rule pt-5" aria-labelledby="hints-h">
      <h2 id="hints-h" className="text-[15px] font-semibold">
        Hints
      </h2>
      <ol className="mt-2 space-y-2">
        {problem.hints.slice(0, shown).map((h, i) => (
          <li key={i} className="rounded-md border-l-2 border-mark bg-sunken px-3 py-2 text-sm">
            {h}
          </li>
        ))}
      </ol>
      {shown < problem.hints.length && (
        <Button
          size="sm"
          variant="ghost"
          className="mt-2 -ml-2"
          onClick={() => {
            setShown(shown + 1)
            markHint(problem.slug, shown + 1)
          }}
        >
          Show hint {shown + 1} of {problem.hints.length}
        </Button>
      )}
    </section>
  )
}

function Editorial({ problem, unlocked, mock }: { problem: ProblemData; unlocked: boolean; mock: boolean }) {
  const [lang, setLang] = useState<Lang>('js')
  useEffect(() => setLang(preferredLang()), [])
  if (mock) {
    return <p className="text-graphite">The editorial is hidden during a mock interview. You'll be able to read it from the summary.</p>
  }
  if (!unlocked) {
    return (
      <div className="max-w-md rounded-lg border border-dashed border-rule-strong p-5">
        <h2 className="font-semibold">Solve it first</h2>
        <p className="mt-1 text-sm text-graphite">
          The editorial unlocks once you submit an accepted solution. Read it now if you're stuck. The problem will then come back for review tomorrow.
        </p>
        <Button className="mt-4" onClick={() => markRevealed(problem.slug)}>
          Show the editorial
        </Button>
      </div>
    )
  }
  return (
    <div>
      {problem.complexity && (
        <p className="mb-5 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span>
            <span className="text-graphite">Time</span> <code className="font-mono">{problem.complexity.time}</code>
          </span>
          <span>
            <span className="text-graphite">Space</span> <code className="font-mono">{problem.complexity.space}</code>
          </span>
        </p>
      )}
      <div className="prose" dangerouslySetInnerHTML={{ __html: problem.editorialHtml }} />
      <section className="mt-8" aria-labelledby="sol-h">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="sol-h" className="text-[15px] font-semibold">
            Reference solution
          </h2>
          <div className="flex rounded-md border border-rule p-0.5 text-[13px]" role="radiogroup" aria-label="Solution language">
            {(['js', 'ts'] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={lang === l}
                onClick={() => setLang(l)}
                className={cx('rounded px-2 py-0.5', lang === l ? 'bg-sunken font-semibold' : 'text-graphite')}
              >
                {LANG_LABEL[l]}
              </button>
            ))}
          </div>
        </div>
        <div className="solution-code" dangerouslySetInnerHTML={{ __html: lang === 'ts' ? problem.solution.tsHtml : problem.solution.jsHtml }} />
      </section>
    </div>
  )
}

function Notes({ slug }: { slug: string }) {
  const [text, setText] = useState(() => getRecord(slug)?.notes ?? '')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <div className="flex h-full flex-col">
      <label htmlFor="notes" className="text-sm text-graphite">
        Say it before you code. Write the idea in one sentence, the time and space, and the edge cases you'll test. Interviewers score this part too.
      </label>
      <textarea
        id="notes"
        value={text}
        onChange={(e) => {
          const v = e.target.value
          setText(v)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => saveNotes(slug, v), 400)
        }}
        placeholder={'Idea: …\nTime: O(…)  Space: O(…)\nEdge cases: empty input, duplicates, …'}
        className="mt-3 min-h-64 flex-1 resize-none rounded-md border border-rule bg-raised p-3 font-mono text-[13px] leading-relaxed outline-none focus:border-accent"
      />
    </div>
  )
}

function StatementPane({ problem, mock, onClose }: { problem: ProblemData; mock: boolean; onClose?: () => void }) {
  const [tab, setTab] = useState<LeftTab>('problem')
  const record = useDsaProgress()[problem.slug]
  const unlocked = record?.status === 'solved' || !!record?.revealed
  const pattern = patternsById.get(problem.pattern)
  const tabs: { id: LeftTab; label: string }[] = [
    { id: 'problem', label: 'Problem' },
    { id: 'editorial', label: 'Editorial' },
    { id: 'notes', label: 'Notes' },
  ]
  return (
    <div className="flex h-full flex-col bg-paper">
      <div role="tablist" aria-label="Problem panes" className="flex shrink-0 gap-1 border-b border-rule px-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cx(
              '-mb-px border-b-2 px-2.5 py-2.5 text-sm',
              tab === t.id ? 'border-accent font-semibold text-ink' : 'border-transparent text-graphite hover:text-ink',
            )}
          >
            {t.label}
          </button>
        ))}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="ml-auto self-center rounded-md p-1 text-graphite hover:bg-sunken hover:text-ink"
            aria-label="Hide problem panel"
            title="Hide problem panel (⌘B)"
          >
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <rect x="3" y="4" width="14" height="12" rx="2" />
              <path d="M8 4v12M12 8l-2 2 2 2" />
            </svg>
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 lg:px-6">
        {tab === 'problem' && (
          <>
            <h1 className="text-2xl font-extrabold tracking-tight">{problem.title}</h1>
            <div className="mt-2 mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <DifficultyText value={problem.difficulty} />
              {!mock && pattern && (
                <Link to="/problems/patterns/$id" params={{ id: pattern.id }} className="text-graphite underline decoration-rule-strong underline-offset-4 hover:text-accent">
                  {pattern.title}
                </Link>
              )}
              {!mock &&
                problem.lists
                  .filter((l) => l !== 'extra')
                  .map((l) => (
                    <span key={l} className="text-graphite">
                      {LIST_LABELS[l]}
                    </span>
                  ))}
              {!mock && problem.leetcode && (
                <a href={`https://leetcode.com/problems/${problem.leetcode}/`} target="_blank" rel="noreferrer" className="text-graphite hover:text-accent">
                  LeetCode
                </a>
              )}
            </div>
            <div className="prose" dangerouslySetInnerHTML={{ __html: problem.statementHtml }} />
            {!mock && <Hints problem={problem} />}
          </>
        )}
        {tab === 'editorial' && <Editorial problem={problem} unlocked={unlocked} mock={mock} />}
        {tab === 'notes' && <Notes slug={problem.slug} />}
      </div>
    </div>
  )
}

// ---------- Console pane ----------

interface RunState {
  kind: 'run' | 'submit'
  running: boolean
  compileError?: string
  inputError?: string
  cases: TestCase[]
  results: CaseResult[]
  timedOut?: boolean
}

const statusText: Record<string, string> = {
  pass: 'Passed',
  fail: 'Wrong answer',
  error: 'Runtime error',
  timeout: 'Time limit exceeded',
  skipped: 'Not run',
  pending: 'Waiting',
  running: 'Running',
}

function ValueBlock({ label, children, tone }: { label: string; children: ReactNode; tone?: 'pass' | 'fail' }) {
  return (
    <div>
      <div className="mb-1 text-xs text-graphite">{label}</div>
      <pre
        className={cx(
          'max-h-48 overflow-auto rounded-md border bg-sunken px-3 py-2 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap break-all',
          tone === 'fail' ? 'border-fail/40' : tone === 'pass' ? 'border-pass/40' : 'border-rule',
        )}
      >
        {children}
      </pre>
    </div>
  )
}

function CaseChips({ results, selected, onSelect, labelPrefix = 'Case' }: { results: CaseResult[]; selected: number; onSelect: (i: number) => void; labelPrefix?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Test cases">
      {results.map((r, i) => (
        <button
          key={i}
          type="button"
          role="tab"
          aria-selected={selected === i}
          onClick={() => onSelect(i)}
          className={cx(
            'flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px]',
            selected === i ? 'bg-sunken font-semibold text-ink' : 'text-graphite hover:bg-sunken',
          )}
        >
          <span
            aria-hidden
            className={cx(
              'size-1.5 rounded-full',
              r.status === 'pass' && 'bg-pass',
              (r.status === 'fail' || r.status === 'error' || r.status === 'timeout') && 'bg-fail',
              (r.status === 'pending' || r.status === 'skipped') && 'bg-rule-strong',
              r.status === 'running' && 'animate-pulse bg-accent',
            )}
          />
          {labelPrefix} {i + 1}
          <span className="sr-only">: {statusText[r.status]}</span>
        </button>
      ))}
    </div>
  )
}

function dueText(dueAt: number | undefined) {
  if (!dueAt) return 'later'
  const days = Math.round((dueAt - Date.now()) / 86_400_000)
  return days <= 1 ? 'tomorrow' : `in ${days} days`
}

function caseInputText(problem: ProblemData, t: TestCase) {
  if (problem.spec.kind === 'class') {
    const c = t as ClassTest
    return `${formatValue(c.ops)}\n${formatValue(c.args)}`
  }
  return problem.spec.params.map((p, i) => `${p.name} = ${formatValue((t as FunctionTest).args[i])}`).join('\n')
}

function ResultView({ problem, run, onRate, rated, mock }: { problem: ProblemData; run: RunState; onRate: (r: Rating) => void; rated: Rating | null; mock: boolean }) {
  const [selected, setSelected] = useState(0)
  const firstFail = run.results.findIndex((r) => r.status === 'fail' || r.status === 'error' || r.status === 'timeout')

  useEffect(() => {
    if (!run.running) setSelected(firstFail >= 0 ? firstFail : 0)
  }, [run.running, firstFail])

  if (run.inputError) return <p className="text-sm text-fail">Couldn't read your test input: {run.inputError}</p>
  if (run.compileError) {
    return (
      <div>
        <h3 className="text-lg font-bold text-fail">Compile error</h3>
        <ValueBlock label="Message" tone="fail">
          {run.compileError}
        </ValueBlock>
      </div>
    )
  }

  const done = run.results.filter((r) => r.status !== 'pending' && r.status !== 'running')
  const passed = run.results.filter((r) => r.status === 'pass').length
  const allPass = !run.running && passed === run.results.length
  const totalMs = run.results.reduce((s, r) => s + (r.ms ?? 0), 0)
  const failing = firstFail >= 0 ? run.results[firstFail] : undefined
  const verdict = run.running
    ? `Running ${done.length + 1} of ${run.results.length}…`
    : allPass
      ? run.kind === 'submit'
        ? 'Accepted'
        : 'Sample cases passed'
      : failing
        ? statusText[failing.status]
        : 'Stopped'

  // Submissions show only the first failing case, like a real judge.
  const visible = run.kind === 'submit' ? (failing ? [firstFail] : []) : run.results.map((_, i) => i)
  const shownIndex = run.kind === 'submit' ? firstFail : selected
  const r = shownIndex >= 0 ? run.results[shownIndex] : undefined
  const t = shownIndex >= 0 ? run.cases[shownIndex] : undefined
  const preview = (rating: Rating) => {
    const prev = getRecord(problem.slug)?.rung ?? -1
    const rung = prev === -1 ? { help: 0, struggled: 1, clean: 2 }[rating] : { help: 0, struggled: prev, clean: Math.min(prev + 1, REVIEW_LADDER.length - 1) }[rating]
    const d = REVIEW_LADDER[rung]
    return d === 1 ? 'tomorrow' : `in ${d} days`
  }

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className={cx('text-lg font-bold', run.running ? 'text-ink' : allPass ? 'text-pass' : 'text-fail')}>{verdict}</h3>
        {!run.running && (
          <span className="text-sm text-graphite">
            {passed} / {run.results.length} {run.kind === 'submit' ? 'tests' : 'cases'} passed
            {totalMs > 0 && ` · ${totalMs < 1 ? '<1' : Math.round(totalMs)} ms`}
          </span>
        )}
      </div>

      {run.kind === 'submit' && allPass && !mock && (
        <div className="rounded-lg border border-rule bg-raised p-4">
          {rated ? (
            <p className="text-sm">
              Saved. This problem will come back for review {dueText(getRecord(problem.slug)?.dueAt)}.{' '}
              <Link to="/" className="text-accent underline underline-offset-4">
                Back to today
              </Link>
            </p>
          ) : (
            <>
              <p className="text-sm font-medium">How did that go? Your answer sets when it comes back for review.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => onRate('help')}>
                  Needed help, review {preview('help')}
                </Button>
                <Button size="sm" onClick={() => onRate('struggled')}>
                  Struggled, review {preview('struggled')}
                </Button>
                <Button size="sm" variant="primary" onClick={() => onRate('clean')}>
                  Clean, review {preview('clean')}
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {run.kind === 'run' && <CaseChips results={run.results} selected={selected} onSelect={setSelected} />}

      {r && t && visible.includes(shownIndex) && (
        <div className="space-y-3">
          {run.kind === 'submit' && <p className="text-sm text-graphite">Failed on test {shownIndex + 1}:</p>}
          <ValueBlock label="Input">{caseInputText(problem, t)}</ValueBlock>
          {r.status === 'error' || r.status === 'timeout' ? (
            <ValueBlock label="Error" tone="fail">
              {r.error}
            </ValueBlock>
          ) : r.status === 'pass' || r.status === 'fail' ? (
            <>
              <ValueBlock label="Your output" tone={r.status === 'pass' ? 'pass' : 'fail'}>
                {formatValue(r.output)}
              </ValueBlock>
              {problem.spec.compare !== 'checker' || r.status === 'fail' ? (
                <ValueBlock label={problem.spec.compare === 'checker' ? 'One valid answer' : 'Expected'}>{formatValue(r.expected)}</ValueBlock>
              ) : null}
              {r.status === 'fail' && r.reason && r.reason !== 'wrong answer' && <p className="text-sm text-fail">{r.reason}</p>}
            </>
          ) : null}
          {!!r.logs?.length && <ValueBlock label="Console">{r.logs.join('\n')}</ValueBlock>}
        </div>
      )}
      {problem.spec.compare !== 'exact' && problem.spec.compare !== 'checker' && !run.running && (
        <p className="text-xs text-faint">
          {problem.spec.compare === 'float' ? 'Numbers are compared with a small tolerance.' : 'Any order is accepted.'}
        </p>
      )}
    </div>
  )
}

function ConsolePane({
  problem,
  fields,
  setFields,
  run,
  tab,
  setTab,
  onRate,
  rated,
  mock,
}: {
  problem: ProblemData
  fields: CaseFields[]
  setFields: (f: CaseFields[]) => void
  run: RunState | null
  tab: 'cases' | 'result'
  setTab: (t: 'cases' | 'result') => void
  onRate: (r: Rating) => void
  rated: Rating | null
  mock: boolean
}) {
  const [selected, setSelected] = useState(0)
  const labels = fieldLabels(problem)
  const current = fields[Math.min(selected, fields.length - 1)]
  return (
    <div className="flex h-full flex-col bg-paper">
      <div role="tablist" aria-label="Console" className="flex shrink-0 items-center gap-1 border-b border-rule px-3">
        {(
          [
            ['cases', 'Test cases'],
            ['result', 'Result'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cx(
              '-mb-px border-b-2 px-2.5 py-2 text-sm',
              tab === id ? 'border-accent font-semibold text-ink' : 'border-transparent text-graphite hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {tab === 'cases' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <CaseChips results={fields.map(() => ({ status: 'pending' }))} selected={selected} onSelect={setSelected} />
              <button
                type="button"
                onClick={() => {
                  setFields([...fields, [...fields[fields.length - 1]]])
                  setSelected(fields.length)
                }}
                className="h-7 rounded-md px-2 text-[13px] text-graphite hover:bg-sunken hover:text-ink"
                aria-label="Add a test case"
              >
                + Add
              </button>
              {fields.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setFields(fields.filter((_, i) => i !== selected))
                    setSelected(Math.max(0, selected - 1))
                  }}
                  className="h-7 rounded-md px-2 text-[13px] text-graphite hover:bg-sunken hover:text-ink"
                >
                  Remove case {selected + 1}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setFields(problem.tests.sample.map((t) => toFields(problem, t)))
                  setSelected(0)
                }}
                className="ml-auto h-7 rounded-md px-2 text-[13px] text-graphite hover:bg-sunken hover:text-ink"
              >
                Reset cases
              </button>
            </div>
            {current &&
              labels.map((label, i) => (
                <label key={label} className="block">
                  <span className="mb-1 block text-xs text-graphite">{label} =</span>
                  <textarea
                    value={current[i]}
                    spellCheck={false}
                    rows={Math.min(6, Math.max(1, Math.ceil(current[i].length / 70)))}
                    onChange={(e) => {
                      const next = fields.map((f) => [...f])
                      next[selected][i] = e.target.value
                      setFields(next)
                    }}
                    className="w-full resize-y rounded-md border border-rule bg-sunken px-3 py-2 font-mono text-[12.5px] leading-relaxed outline-none focus:border-accent"
                  />
                </label>
              ))}
            <p className="text-xs text-faint">Values are JSON. Expected output for edited cases is computed with the reference solution.</p>
          </div>
        )}
        {tab === 'result' &&
          (run ? (
            <ResultView problem={problem} run={run} onRate={onRate} rated={rated} mock={mock} />
          ) : (
            <p className="text-sm text-graphite">
              Run your code to see results here. <Kbd>⌘</Kbd> <Kbd>↵</Kbd> runs the test cases. <Kbd>⌘</Kbd> <Kbd>⇧</Kbd> <Kbd>↵</Kbd> submits.
            </p>
          ))}
      </div>
    </div>
  )
}

// ---------- Workspace ----------

interface WorkspaceProps {
  problem: ProblemData
  mock?: boolean
  onAccepted?: (slug: string) => void
  banner?: ReactNode
}

export default function Workspace({ problem, mock = false, onAccepted, banner }: WorkspaceProps) {
  const initial = getRecord(problem.slug)
  const [lang, setLang] = useState<Lang>(initial?.lang ?? preferredLang())
  const [code, setCode] = useState(() => initial?.code?.[initial?.lang ?? preferredLang()] ?? problem.starter[initial?.lang ?? preferredLang()])
  const [fields, setFields] = useState<CaseFields[]>(() => problem.tests.sample.map((t) => toFields(problem, t)))
  const [run, setRun] = useState<RunState | null>(null)
  const [consoleTab, setConsoleTab] = useState<'cases' | 'result'>('cases')
  const [rated, setRated] = useState<Rating | null>(null)
  const [startedAt] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())
  const [showTimer, setShowTimer] = useState(true)
  const handle = useRef<RunHandle | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const wide = useMediaQuery('(min-width: 1024px)')

  useEffect(() => {
    if (mock) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [mock])

  useEffect(
    () => () => {
      handle.current?.cancel()
      clearTimeout(saveTimer.current)
    },
    [],
  )

  const onCodeChange = (value: string) => {
    setCode(value)
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => saveCode(problem.slug, lang, value), 400)
  }

  const switchLang = (next: Lang) => {
    if (next === lang) return
    clearTimeout(saveTimer.current)
    saveCode(problem.slug, lang, code)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      // ignore
    }
    setLang(next)
    setCode(getRecord(problem.slug)?.code?.[next] ?? problem.starter[next])
  }

  const resetCode = () => {
    if (!confirm('Replace your code with the starter template?')) return
    onCodeChange(problem.starter[lang])
  }

  const execute = useCallback(
    (kind: 'run' | 'submit') => {
      handle.current?.cancel()
      clearTimeout(saveTimer.current)
      saveCode(problem.slug, lang, code)
      setConsoleTab('result')
      setRated(null)

      let cases: TestCase[]
      if (kind === 'run') {
        try {
          cases = fields.map((f) => parseFields(problem, f))
        } catch (e) {
          setRun({ kind, running: false, inputError: (e as Error).message, cases: [], results: [] })
          return
        }
      } else {
        cases = [...problem.tests.sample, ...problem.tests.hidden]
      }

      setRun({ kind, running: true, cases, results: cases.map(() => ({ status: 'pending' })) })
      const h = runInWorker(
        {
          code,
          lang,
          spec: problem.spec,
          cases: cases.map((test) => ({ test })),
          reference: kind === 'run' ? problem.solution.js : undefined,
          checker: problem.checker,
        },
        (results) => setRun((r) => (r ? { ...r, results } : r)),
      )
      handle.current = h
      h.done.then((outcome) => {
        if (handle.current !== h) return
        setRun((r) => (r ? { ...r, running: false, results: outcome.results.length ? outcome.results : r.results, compileError: outcome.compileError, timedOut: outcome.timedOut } : r))
        if (kind === 'submit') {
          const accepted = !outcome.compileError && outcome.results.length > 0 && outcome.results.every((x) => x.status === 'pass')
          recordSubmit(problem.slug, accepted)
          if (accepted) onAccepted?.(problem.slug)
        }
      })
    },
    [code, lang, fields, problem, onAccepted],
  )

  const onRate = (rating: Rating) => {
    rateSolve(problem.slug, rating, Date.now() - startedAt)
    setRated(rating)
  }

  const running = !!run?.running

  const toolbar = (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-rule bg-paper px-3">
      <label>
        <span className="sr-only">Language</span>
        <select value={lang} onChange={(e) => switchLang(e.target.value as Lang)} className="h-7 rounded-md border border-rule bg-raised px-1.5 text-[13px]">
          <option value="js">JavaScript</option>
          <option value="ts">TypeScript</option>
        </select>
      </label>
      <Button size="sm" variant="ghost" onClick={resetCode}>
        Reset
      </Button>
      {!mock && (
        <button
          type="button"
          onClick={() => setShowTimer((s) => !s)}
          className="h-7 rounded-md px-2 font-mono text-[13px] tabular-nums text-graphite hover:bg-sunken"
          aria-label={showTimer ? 'Hide timer' : 'Show timer'}
          title={showTimer ? 'Hide timer' : 'Show timer'}
        >
          {showTimer ? formatClock(now - startedAt) : '--:--'}
        </button>
      )}
      <div className="ml-auto flex items-center gap-2">
        <Button size="sm" onClick={() => execute('run')} disabled={running} title="Run sample cases (⌘↵)">
          Run
        </Button>
        <Button size="sm" variant="primary" onClick={() => execute('submit')} disabled={running} title="Submit against all tests (⌘⇧↵)">
          Submit
        </Button>
      </div>
    </div>
  )

  const editor = (
    <div className="flex h-full flex-col bg-raised">
      {toolbar}
      <div className="min-h-0 flex-1">
        <Suspense fallback={<Spinner label="Loading editor" />}>
          <CodeEditor path={`${problem.slug}.${lang}`} lang={lang} value={code} onChange={onCodeChange} onRun={() => execute('run')} onSubmit={() => execute('submit')} />
        </Suspense>
      </div>
    </div>
  )

  const consolePane = (
    <ConsolePane problem={problem} fields={fields} setFields={setFields} run={run} tab={consoleTab} setTab={setConsoleTab} onRate={onRate} rated={rated} mock={mock} />
  )

  const [panelOpen, setPanelOpen] = useState(true)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setPanelOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const statement = useMemo(() => <StatementPane problem={problem} mock={mock} onClose={() => setPanelOpen(false)} />, [problem, mock])

  const rightPane = (
    <ClientOnly fallback={<Spinner label="Loading editor" />}>
      <Split direction="column" storageKey="pb-split-editor" initial={0.62} min={0.25} max={0.85} className="h-full" first={editor} second={consolePane} />
    </ClientOnly>
  )

  // The editor and console depend on saved code and timers, so they render
  // only on the client; the statement is in the prerendered HTML.
  if (!wide) {
    return (
      <div>
        {banner}
        <div className="border-b border-rule">{statement}</div>
        <ClientOnly fallback={<Spinner label="Loading editor" />}>
          <div className="h-[65vh] border-b border-rule">{editor}</div>
          <div className="min-h-[40vh]">{consolePane}</div>
        </ClientOnly>
      </div>
    )
  }

  if (!panelOpen) {
    return (
      <div className="flex h-full flex-col">
        {banner}
        <div className="flex min-h-0 flex-1">
          <div className="flex w-9 shrink-0 flex-col items-center border-r border-rule bg-paper pt-2">
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="rounded-md p-1 text-graphite hover:bg-sunken hover:text-ink"
              aria-label="Show problem panel"
              title="Show problem panel (⌘B)"
            >
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <rect x="3" y="4" width="14" height="12" rx="2" />
                <path d="M8 4v12M11 8l2 2-2 2" />
              </svg>
            </button>
            <span className="mt-3 text-[11px] font-medium text-graphite [writing-mode:vertical-rl]">{problem.title}</span>
          </div>
          <div className="min-w-0 flex-1">{rightPane}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      {banner}
      <Split direction="row" storageKey="pb-split-main" initial={0.42} min={0.25} max={0.7} className="min-h-0 flex-1" first={statement} second={rightPane} />
    </div>
  )
}
