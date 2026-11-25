import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, cx, Kbd, Spinner } from '../components/ui'
import type { JsQuestionData } from '../lib/contentTypes'
import { getFe, recordFeAttempt, saveFeCode, useFeProgress, feKey } from './progress'
import { Hints, ItemHeader, Locked, TabbedPane, usePanelClose, WorkspaceLayout } from './FeLayout'
import { runJsInWorker, type JsRunState } from './jsRunner'
import { revealSolution, SolvedPanel } from '../items/ItemNav'
import { NotesPane } from '../items/NotesPane'
import { useReviews } from '../items/review'
import { confirmDialog } from '../lib/dialog'

const CodeEditor = lazy(() => import('../dsa/CodeEditor'))
type Lang = 'js' | 'ts'
const LANG_KEY = 'prepbench-lang'

function preferredLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'ts' ? 'ts' : 'js'
  } catch {
    return 'js'
  }
}

function Statement({ q, mock }: { q: JsQuestionData; mock: boolean }) {
  const close = usePanelClose()
  const progress = useFeProgress()
  const record = progress[feKey('js', q.slug)]
  const [revealed, setRevealed] = useState(false)
  const review = useReviews()[`js:${q.slug}`]
  const unlocked = record?.status === 'solved' || revealed || !!review?.revealed
  const [solLang, setSolLang] = useState<Lang>('js')
  const tabs = [
    {
      id: 'problem',
      label: 'Problem',
      render: () => (
        <>
          <ItemHeader title={q.title} difficulty={q.difficulty} frequency={mock ? 'low' : q.frequency} extra={!mock && q.tags.length ? <span className="text-graphite">{q.tags.join(' · ')}</span> : null} />
          <div className="prose" dangerouslySetInnerHTML={{ __html: q.statementHtml }} />
          <section className="mt-6">
            <h2 className="text-[15px] font-semibold">Tests</h2>
            <ul className="mt-2 space-y-1 text-sm text-graphite">
              {q.testNames.map((n) => (
                <li key={n} className="flex gap-2">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-rule-strong" />
                  {n}
                </li>
              ))}
            </ul>
          </section>
          {!mock && <Hints hints={q.hints} storageKey={`hints:js:${q.slug}`} />}
        </>
      ),
    },
    {
      id: 'tests',
      label: 'Tests',
      render: () => (
        <div>
          <p className="mb-3 text-sm text-graphite">
            Timers in your code use a fake clock: <code className="font-mono">clock.tick(ms)</code> moves time forward. <code className="font-mono">fn()</code> creates a spy.
          </p>
          <div className="solution-code" dangerouslySetInnerHTML={{ __html: q.testsHtml }} />
        </div>
      ),
    },
    ...(mock
      ? []
      : [
          {
            id: 'solution',
            label: 'Solution',
            render: () =>
              unlocked ? (
                <div>
                  <div className="prose" dangerouslySetInnerHTML={{ __html: q.editorialHtml }} />
                  <div className="mt-6 mb-2 flex items-center justify-between">
                    <h2 className="text-[15px] font-semibold">Reference solution</h2>
                    <div className="flex rounded-md border border-rule p-0.5 text-[13px]" role="radiogroup" aria-label="Solution language">
                      {(['js', 'ts'] as Lang[]).map((l) => (
                        <button key={l} type="button" role="radio" aria-checked={solLang === l} onClick={() => setSolLang(l)} className={cx('rounded px-2 py-0.5', solLang === l ? 'bg-sunken font-semibold' : 'text-graphite')}>
                          {l === 'js' ? 'JavaScript' : 'TypeScript'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="solution-code" dangerouslySetInnerHTML={{ __html: solLang === 'ts' ? q.solution.tsHtml : q.solution.jsHtml }} />
                </div>
              ) : (
                <Locked
                  onReveal={() => {
                    setRevealed(true)
                    revealSolution(`js:${q.slug}`, record?.status === 'solved')
                  }}
                />
              ),
          },
          { id: 'notes', label: 'Notes', render: () => <NotesPane itemKey={`js:${q.slug}`} /> },
        ]),
  ]
  return <TabbedPane tabs={tabs} onClose={close} />
}

export function TestResults({ run, names, empty, solvedKey }: { run: JsRunState | null; names: string[]; empty: ReactNode; solvedKey?: string }) {
  const [open, setOpen] = useState<number | null>(null)
  useEffect(() => {
    if (run && !run.running) setOpen(run.results.findIndex((r) => r?.status === 'fail'))
  }, [run])
  if (!run) return <div className="p-4 text-sm text-graphite">{empty}</div>
  const passed = run.results.filter((r) => r?.status === 'pass').length
  const total = run.results.length || names.length
  const allPass = !run.running && !run.loadError && !run.timedOut && passed === total && total > 0
  return (
    <div className="space-y-3 p-4" aria-live="polite">
      <div className="flex flex-wrap items-baseline gap-x-4">
        <h3 className={cx('text-lg font-bold', run.running ? 'text-ink' : allPass ? 'text-pass' : 'text-fail')}>
          {run.running ? 'Running…' : run.loadError ? 'Your code did not load' : run.timedOut ? 'Time limit exceeded' : allPass ? 'All tests passed' : `${total - passed} failing`}
        </h3>
        {!run.loadError && (
          <span className="text-sm text-graphite">
            {passed} / {total} passed
          </span>
        )}
      </div>
      {allPass && solvedKey && <SolvedPanel itemKey={solvedKey} />}
      {run.loadError && <pre className="rounded-md border border-fail/40 bg-sunken px-3 py-2 font-mono text-[12.5px] whitespace-pre-wrap">{run.loadError}</pre>}
      {run.timedOut && (
        <p className="text-sm text-fail">
          "{names[run.timedOut.index] ?? 'A test'}" never finished. Look for an infinite loop or a busy-wait.
        </p>
      )}
      <ul className="divide-y divide-rule rounded-md border border-rule">
        {(run.results.length ? run.results : names.map(() => null)).map((r, i) => {
          const name = r?.name ?? names[i] ?? `Test ${i + 1}`
          const status = r?.status ?? (run.running ? 'pending' : 'skipped')
          return (
            <li key={i}>
              <button type="button" onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-sunken" aria-expanded={open === i}>
                {/* Keyed by status so each result pops in as it lands. */}
                <span key={status} aria-hidden className={cx('pb-pop size-2 shrink-0 rounded-full', status === 'pass' ? 'bg-pass' : status === 'fail' ? 'bg-fail' : 'bg-rule-strong')} />
                <span className="min-w-0 flex-1">{name}</span>
                <span className="sr-only">{status}</span>
              </button>
              {open === i && r && (r.error || r.logs.length > 0) && (
                <div className="space-y-2 px-3 pb-3">
                  {r.error && <pre className="rounded-md border border-fail/40 bg-sunken px-3 py-2 font-mono text-[12.5px] whitespace-pre-wrap">{r.error}</pre>}
                  {r.logs.length > 0 && <pre className="rounded-md border border-rule bg-sunken px-3 py-2 font-mono text-[12.5px] whitespace-pre-wrap">{r.logs.join('\n')}</pre>}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function JsWorkspace({ q, mock = false, banner, onSolved }: { q: JsQuestionData; mock?: boolean; banner?: ReactNode; onSolved?: (slug: string) => void }) {
  const [lang, setLang] = useState<Lang>('js')
  const [code, setCode] = useState(q.starter.js)
  const [run, setRun] = useState<JsRunState | null>(null)
  const handle = useRef<{ cancel: () => void } | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Restore saved code after hydration.
  useEffect(() => {
    const saved = getFe('js', q.slug)
    const l = saved?.lang ?? preferredLang()
    setLang(l)
    setCode(saved?.code?.[l] ?? q.starter[l])
  }, [q])

  useEffect(() => () => handle.current?.cancel(), [])

  const onChange = (value: string) => {
    setCode(value)
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => saveFeCode('js', q.slug, lang, value), 400)
  }

  const switchLang = (next: Lang) => {
    if (next === lang) return
    saveFeCode('js', q.slug, lang, code)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      // ignore
    }
    setLang(next)
    setCode(getFe('js', q.slug)?.code?.[next] ?? q.starter[next])
  }

  const runTests = useCallback(() => {
    handle.current?.cancel()
    clearTimeout(saveTimer.current)
    saveFeCode('js', q.slug, lang, code)
    const h = runJsInWorker({ code, lang, exports: q.exports, tests: q.tests, dom: q.dom }, q.testNames.length, setRun)
    handle.current = h
    h.done.then((s) => {
      if (handle.current !== h) return
      const solved = !s.loadError && !s.timedOut && s.results.length > 0 && s.results.every((r) => r?.status === 'pass')
      recordFeAttempt('js', q.slug, solved)
      if (solved) onSolved?.(q.slug)
    })
  }, [code, lang, q, onSolved])

  const editor = (
    <div className="flex h-full flex-col bg-raised">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-rule bg-paper px-3">
        <label>
          <span className="sr-only">Language</span>
          <select value={lang} onChange={(e) => switchLang(e.target.value as Lang)} className="h-7 rounded-md border border-rule bg-raised px-1.5 text-[13px]">
            <option value="js">JavaScript</option>
            <option value="ts">TypeScript</option>
          </select>
        </label>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            void confirmDialog({ title: 'Replace your code with the starter?', body: 'What you have written here is replaced.', confirmLabel: 'Replace', danger: true }).then((ok) => ok && onChange(q.starter[lang]))
          }}
        >
          Reset
        </Button>
        <Button size="sm" variant="primary" className="ml-auto" onClick={runTests} disabled={!!run?.running} title="Submit: run every test (⌘↵ or ⌘⇧↵)">
          Submit
        </Button>
      </div>
      <div className="min-h-0 flex-1">
        <Suspense fallback={<Spinner label="Loading editor" />}>
          <CodeEditor path={`js-${q.slug}.${lang}`} lang={lang} value={code} onChange={onChange} onRun={runTests} onSubmit={runTests} />
        </Suspense>
      </div>
    </div>
  )

  const results = (
    <div className="h-full overflow-y-auto bg-paper">
      <TestResults
        run={run}
        names={q.testNames}
        solvedKey={mock ? undefined : `js:${q.slug}`}
        empty={
          <>
            {q.testNames.length} tests. <Kbd>⌘</Kbd> <Kbd>↵</Kbd> submits.
          </>
        }
      />
    </div>
  )

  return <WorkspaceLayout title={q.title} banner={banner} left={<Statement q={q} mock={mock} />} editor={editor} results={results} />
}
