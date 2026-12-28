import { SandpackPreview, SandpackProvider, useSandpack } from '@codesandbox/sandpack-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ReactTestRunner, REACT_TEST_SETUP, SandboxOffline } from '../components/ExerciseWorkspace'
import { Button, cx, Spinner } from '../components/ui'
import type { UiQuestionData } from '../lib/contentTypes'
import { confirmDialog } from '../lib/dialog'
import { useOnline } from '../lib/network'
import { questionProgress } from '../lib/progress'
import { useTheme } from '../lib/theme'
import { allPassed, type TestResult } from '../lib/testRunner'
import { revealSolution, SolvedPanel } from '../items/ItemNav'
import { NotesPane } from '../items/NotesPane'
import { useReviews } from '../items/review'
import { Hints, ItemHeader, Locked, TabbedPane, TestResults, usePanelClose, WorkspaceLayout } from './FeLayout'
import { injectFirst, mountInIframe, PREVIEW_STORAGE_SHIM, runUiTests } from './uiHarness'

const CodeEditor = lazy(() => import('../dsa/CodeEditor'))

type Mode = 'react' | 'vanilla'
const MODE_LABEL: Record<Mode, string> = { react: 'React', vanilla: 'Vanilla JS' }
const FILE: Record<Mode, string> = { react: '/App.js', vanilla: 'index.html' }

function Statement({ q, mode }: { q: UiQuestionData; mode: Mode }) {
  const close = usePanelClose()
  const progress = questionProgress.useAll()[q.id]
  const [revealed, setRevealed] = useState(false)
  const review = useReviews()[`ui:${q.id}`]
  const solved = progress?.status === 'solved'
  const unlocked = solved || revealed || !!review?.revealed
  return (
    <TabbedPane
      onClose={close}
      tabs={[
        {
          id: 'problem',
          label: 'Problem',
          render: () => (
            <>
              <ItemHeader
                title={q.title}
                difficulty={q.difficulty}
                frequency={q.frequency}
                extra={
                  <>
                    <span className="text-graphite">{q.category}</span>
                    {(progress?.solvedModes ?? []).map((m) => (
                      <span key={m} className="rounded bg-pass/15 px-1.5 text-xs leading-5 text-pass">
                        Solved in {MODE_LABEL[m]}
                      </span>
                    ))}
                  </>
                }
              />
              <div className="prose" dangerouslySetInnerHTML={{ __html: q.statementHtml }} />
              <Hints hints={q.hints} storageKey={`hints:ui:${q.id}`} />
            </>
          ),
        },
        {
          id: 'tests',
          label: 'Tests',
          render: () => (
            <>
              <p className="mb-3 text-sm text-graphite">
                {mode === 'react'
                  ? 'React tests render <App /> with Testing Library in an in-browser sandbox.'
                  : 'Vanilla tests load a fresh copy of your page for every test and drive it with Testing Library queries and events. Each test gets its own empty localStorage.'}
              </p>
              <pre className="overflow-x-auto rounded-md border border-rule bg-sunken p-3 font-mono text-[12.5px] leading-relaxed">{q[mode].tests}</pre>
            </>
          ),
        },
        {
          id: 'solution',
          label: 'Solution',
          render: () =>
            unlocked ? (
              <div>
                <div className="prose" dangerouslySetInnerHTML={{ __html: q.editorialHtml }} />
                {(['react', 'vanilla'] as const).map((m) => (
                  <section key={m}>
                    <h2 className="mt-6 mb-2 text-[15px] font-semibold">{MODE_LABEL[m]} solution</h2>
                    <div className="solution-code" dangerouslySetInnerHTML={{ __html: q[m].solutionHtml }} />
                  </section>
                ))}
              </div>
            ) : (
              <Locked
                onReveal={() => {
                  setRevealed(true)
                  revealSolution(`ui:${q.id}`, solved)
                }}
              />
            ),
        },
        { id: 'notes', label: 'Notes', render: () => <NotesPane itemKey={`ui:${q.id}`} /> },
      ]}
    />
  )
}

// Keeps Sandpack's /App.js in step with the editor while in React mode.
function Editor({ q, mode, code, onChange, onRun, onSubmit }: { q: UiQuestionData; mode: Mode; code: string; onChange: (v: string) => void; onRun: () => void; onSubmit: () => void }) {
  const { sandpack } = useSandpack()
  return (
    <Suspense fallback={<Spinner label="Loading editor" />}>
      <CodeEditor
        key={mode}
        path={`ui/${q.id}/${mode === 'react' ? 'App.jsx' : 'index.html'}`}
        lang="js"
        language={mode === 'react' ? 'javascript' : 'html'}
        value={code}
        onChange={(v) => {
          onChange(v)
          if (mode === 'react') sandpack.updateFile('/App.js', v)
        }}
        onRun={onRun}
        onSubmit={onSubmit}
      />
    </Suspense>
  )
}

// Remounted (by key) to reload, which also shows the latest code at once.
function VanillaPreview({ code }: { code: string }) {
  const [html, setHtml] = useState(code)
  useEffect(() => {
    const t = setTimeout(() => setHtml(code), 400)
    return () => clearTimeout(t)
  }, [code])
  return (
    <iframe
      title="Preview"
      srcDoc={injectFirst(html, PREVIEW_STORAGE_SHIM)}
      sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
      className="h-full w-full bg-white"
    />
  )
}

function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <div role="radiogroup" aria-label="Solve in" className="flex overflow-hidden rounded-md border border-rule-strong text-[13px]">
      {(['react', 'vanilla'] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={mode === m}
          onClick={() => onChange(m)}
          className={cx('px-2.5 py-1', mode === m ? 'bg-ink font-semibold text-paper' : 'text-graphite hover:bg-sunken hover:text-ink')}
        >
          {MODE_LABEL[m]}
        </button>
      ))}
    </div>
  )
}

export default function UiWorkspace({ q, banner }: { q: UiQuestionData; banner?: ReactNode }) {
  const theme = useTheme()
  const online = useOnline()
  // Client-only (see the route), so saved code is read synchronously and
  // Sandpack never bundles the starter first.
  const saved = useMemo(() => questionProgress.getProgress(q.id), [q.id])
  const [mode, setModeState] = useState<Mode>(saved.mode ?? 'react')
  const [code, setCode] = useState<Record<Mode, string>>({ react: saved.reactCode ?? q.react.starter, vanilla: saved.vanillaCode ?? q.vanilla.starter })
  const [results, setResults] = useState<Record<Mode, TestResult[] | null>>({ react: null, vanilla: null })
  const [pane, setPane] = useState<'preview' | 'results'>('preview')
  const [running, setRunning] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const submitBox = useRef<HTMLDivElement>(null)

  const files = useMemo(() => ({ '/App.js': code.react, '/App.test.js': q.react.tests }), [code.react, q.react.tests])

  function setMode(m: Mode) {
    setModeState(m)
    setPane('preview')
    questionProgress.saveProgress({ questionId: q.id, mode: m })
  }

  function onChange(v: string) {
    const m = mode
    setCode((c) => ({ ...c, [m]: v }))
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      const prev = questionProgress.getProgress(q.id)
      questionProgress.saveProgress({ questionId: q.id, [m === 'react' ? 'reactCode' : 'vanillaCode']: v, status: prev.status === 'not-started' ? 'in-progress' : prev.status })
    }, 400)
  }

  function record(m: Mode, r: TestResult[]) {
    setResults((prev) => ({ ...prev, [m]: r }))
    setPane('results')
    const passed = allPassed(r)
    const prev = questionProgress.getProgress(q.id)
    const modes = new Set(prev.solvedModes ?? [])
    if (passed) modes.add(m)
    questionProgress.saveProgress({
      questionId: q.id,
      [m === 'react' ? 'reactCode' : 'vanillaCode']: code[m],
      status: passed || prev.status === 'solved' ? 'solved' : 'in-progress',
      lastTestResult: passed ? 'pass' : 'fail',
      solvedModes: [...modes],
    })
  }

  async function submitVanilla() {
    if (running) return
    setRunning(true)
    const html = code.vanilla
    try {
      const out = await runUiTests({ html, tests: q.vanilla.tests, mount: mountInIframe })
      record('vanilla', out.loadError ? [{ name: 'Test file', pass: false, error: out.loadError }] : out.results)
    } finally {
      setRunning(false)
    }
  }

  function submit() {
    if (mode === 'vanilla') void submitVanilla()
    else submitBox.current?.querySelector('button')?.click()
  }

  function run() {
    setPane('preview')
    if (mode === 'vanilla') setReloadKey((k) => k + 1)
  }

  const current = results[mode]
  const count = current ? `${current.filter((r) => r.pass).length}/${current.length}` : null

  return (
    <SandpackProvider style={{ height: '100%' }} template="react" theme={theme === 'dark' ? 'dark' : 'light'} files={files} customSetup={REACT_TEST_SETUP}>
      <WorkspaceLayout
        title={q.title}
        banner={banner}
        editorSplit={{ storageKey: 'pb-ui-split-editor', initial: 0.55 }}
        left={<Statement q={q} mode={mode} />}
        editor={
          <div className="flex h-full flex-col bg-raised">
            <div className="flex h-11 shrink-0 items-center gap-2 border-b border-rule bg-paper px-3">
              <ModeSwitch mode={mode} onChange={setMode} />
              <code className="hidden font-mono text-[13px] text-graphite sm:inline">{FILE[mode]}</code>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  void confirmDialog({ title: `Replace your ${MODE_LABEL[mode]} code with the starter?`, body: 'What you have written in this mode is replaced.', confirmLabel: 'Replace', danger: true }).then((ok) => ok && onChange(q[mode].starter))
                }}
              >
                Reset
              </Button>
              <div className="ml-auto flex items-center gap-2" ref={submitBox}>
                {mode === 'react' ? (
                  <ReactTestRunner codeVersion={code.react} label="Submit" onResults={(r) => record('react', r)} />
                ) : (
                  <button type="button" onClick={() => void submitVanilla()} disabled={running} className="rounded-md bg-ink px-3 py-1 text-xs font-medium text-paper disabled:opacity-50">
                    {running ? 'Running…' : 'Submit'}
                  </button>
                )}
              </div>
            </div>
            <div className="min-h-0 flex-1">
              <Editor q={q} mode={mode} code={code[mode]} onChange={onChange} onRun={run} onSubmit={submit} />
            </div>
          </div>
        }
        results={
          <div className="flex h-full flex-col bg-paper">
            <div role="tablist" className="flex h-10 shrink-0 items-center gap-1 border-b border-rule px-3">
              {(['preview', 'results'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={pane === p}
                  onClick={() => setPane(p)}
                  className={cx('px-2.5 py-2 text-sm', pane === p ? 'font-semibold text-ink' : 'text-graphite hover:text-ink')}
                >
                  {p === 'preview' ? 'Preview' : 'Test results'}
                  {p === 'results' && count && <span className={cx('ml-1.5 text-xs', allPassed(current!) ? 'text-pass' : 'text-fail')}>{count}</span>}
                </button>
              ))}
              {pane === 'preview' && mode === 'vanilla' && (
                <Button size="sm" variant="ghost" className="ml-auto" onClick={run} title="Reload the preview (⌘Enter)">
                  Reload
                </Button>
              )}
            </div>
            {/* The preview stays mounted under the results so it doesn't reload on every switch. */}
            <div className={cx('min-h-0 flex-1', pane !== 'preview' && 'hidden')}>
              {mode === 'react' ? online ? <SandpackPreview className="h-full" showOpenInCodeSandbox={false} showRefreshButton /> : <SandboxOffline onUseVanilla={() => setMode('vanilla')} /> : <VanillaPreview key={reloadKey} code={code.vanilla} />}
            </div>
            <div className={cx('min-h-0 flex-1 overflow-y-auto p-4', pane !== 'results' && 'hidden')}>
              {mode === 'react' && !online && (
                <p className="mb-3 rounded-md border border-dashed border-rule bg-sunken px-3 py-2 text-[13px] text-graphite">
                  React tests run in CodeSandbox's bundler and need a connection. Vanilla JS runs entirely in your browser.
                </p>
              )}
              <TestResults
                results={current}
                idle={mode === 'react' ? 'Submit runs the tests in an in-browser React sandbox. The first run takes a few seconds while dependencies load.' : 'Submit loads your page fresh for each test and checks it with Testing Library. It runs in your browser, offline too.'}
              />
              {current && allPassed(current) && <SolvedPanel className="mt-4" itemKey={`ui:${q.id}`} />}
            </div>
          </div>
        }
      />
    </SandpackProvider>
  )
}
