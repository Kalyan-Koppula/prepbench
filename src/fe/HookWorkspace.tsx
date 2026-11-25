import { SandpackProvider, useSandpack } from '@codesandbox/sandpack-react'
import { lazy, Suspense, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ReactTestRunner, REACT_TEST_SETUP } from '../components/ExerciseWorkspace'
import { Button, cx, Spinner } from '../components/ui'
import type { HookQuestionData } from '../lib/contentTypes'
import { useOnline } from '../lib/network'
import { useTheme } from '../lib/theme'
import type { TestResult } from '../lib/testRunner'
import { Hints, ItemHeader, Locked, TabbedPane, usePanelClose, WorkspaceLayout } from './FeLayout'
import { feKey, getFe, recordFeAttempt, saveFeCode, useFeProgress } from './progress'
import { revealSolution, SolvedPanel } from '../items/ItemNav'
import { NotesPane } from '../items/NotesPane'
import { useReviews } from '../items/review'
import { confirmDialog } from '../lib/dialog'

const CodeEditor = lazy(() => import('../dsa/CodeEditor'))

// A minimal App so the Sandpack preview has something to mount; the hook
// is exercised by the tests, not the preview.
const APP = `export default function App() {\n  return <p style={{ fontFamily: 'sans-serif' }}>Run the tests to check your hook.</p>\n}\n`

function Statement({ q }: { q: HookQuestionData }) {
  const close = usePanelClose()
  const progress = useFeProgress()
  const [revealed, setRevealed] = useState(false)
  const review = useReviews()[`hook:${q.slug}`]
  const solved = progress[feKey('hook', q.slug)]?.status === 'solved'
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
              <ItemHeader title={q.title} difficulty={q.difficulty} frequency={q.frequency} extra={<code className="font-mono text-graphite">/{q.hook}.js</code>} />
              <div className="prose" dangerouslySetInnerHTML={{ __html: q.statementHtml }} />
              <p className="mt-6 rounded-md border-l-2 border-mark bg-sunken px-3 py-2 text-sm text-graphite">
                Sandbox tip: tests run your hook against the preview's DOM, so reach browser APIs through <code className="font-mono">window</code> (<code className="font-mono">window.localStorage</code>, <code className="font-mono">new window.CustomEvent(…)</code>) rather than bare globals.
              </p>
              <Hints hints={q.hints} storageKey={`hints:hook:${q.slug}`} />
            </>
          ),
        },
        {
          id: 'tests',
          label: 'Tests',
          render: () => <pre className="overflow-x-auto rounded-md border border-rule bg-sunken p-3 font-mono text-[12.5px] leading-relaxed">{q.tests}</pre>,
        },
        {
          id: 'solution',
          label: 'Solution',
          render: () =>
            unlocked ? (
              <div>
                <div className="prose" dangerouslySetInnerHTML={{ __html: q.editorialHtml }} />
                <h2 className="mt-6 mb-2 text-[15px] font-semibold">Reference solution</h2>
                <div className="solution-code" dangerouslySetInnerHTML={{ __html: q.solutionHtml }} />
              </div>
            ) : (
              <Locked
                onReveal={() => {
                  setRevealed(true)
                  revealSolution(`hook:${q.slug}`, solved)
                }}
              />
            ),
        },
        { id: 'notes', label: 'Notes', render: () => <NotesPane itemKey={`hook:${q.slug}`} /> },
      ]}
    />
  )
}

function SyncedEditor({ path, code, onChange }: { path: string; code: string; onChange: (v: string) => void }) {
  const { sandpack } = useSandpack()
  return (
    <Suspense fallback={<Spinner label="Loading editor" />}>
      <CodeEditor
        path={`hook${path}`}
        lang="js"
        value={code}
        onChange={(v) => {
          onChange(v)
          sandpack.updateFile(path, v)
        }}
        onRun={() => {}}
        onSubmit={() => {}}
      />
    </Suspense>
  )
}

function Results({ results, running }: { results: TestResult[] | null; running: boolean }): ReactNode {
  if (!results) return <p className="text-sm text-graphite">{running ? 'Running…' : 'Tests run in an in-browser React sandbox. The first run takes a few seconds while dependencies load.'}</p>
  const passed = results.filter((r) => r.pass).length
  const allPass = results.length > 0 && passed === results.length
  return (
    <div className="space-y-3">
      <div className="flex items-baseline gap-4">
        <h3 className={cx('text-lg font-bold', allPass ? 'text-pass' : 'text-fail')}>{allPass ? 'All tests passed' : `${results.length - passed} failing`}</h3>
        <span className="text-sm text-graphite">
          {passed} / {results.length} passed
        </span>
      </div>
      <ul className="divide-y divide-rule rounded-md border border-rule">
        {results.map((r, i) => (
          <li key={i} className="pb-enter px-3 py-2 text-sm" style={{ '--i': i } as CSSProperties}>
            <div className="flex items-center gap-2">
              <span aria-hidden className={cx('pb-pop size-2 shrink-0 rounded-full', r.pass ? 'bg-pass' : 'bg-fail')} />
              <span>{r.name}</span>
            </div>
            {!r.pass && r.error && <pre className="mt-2 rounded-md border border-fail/40 bg-sunken px-3 py-2 font-mono text-[12px] whitespace-pre-wrap">{r.error.slice(0, 1200)}</pre>}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function HookWorkspace({ q, banner }: { q: HookQuestionData; banner?: ReactNode }) {
  const theme = useTheme()
  const online = useOnline()
  // This component only renders on the client (see the route), so saved code
  // can be read synchronously. Swapping it in after mount would make Sandpack
  // bundle the starter first and test that.
  const [code, setCode] = useState(() => getFe('hook', q.slug)?.code?.js ?? q.starter)
  const [results, setResults] = useState<TestResult[] | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const path = `/${q.hook}.js`

  // Like the machine-coding workspace, the current code flows into Sandpack's
  // files so the test client always bundles what's in the editor.
  const files = useMemo(() => ({ '/App.js': APP, [path]: code, [`/${q.hook}.test.js`]: q.tests }), [path, code, q.hook, q.tests])

  const onChange = (v: string) => {
    setCode(v)
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => saveFeCode('hook', q.slug, 'js', v), 400)
  }

  return (
    <SandpackProvider template="react" theme={theme === 'dark' ? 'dark' : 'light'} files={files} customSetup={REACT_TEST_SETUP}>
      <WorkspaceLayout
        title={q.title}
        banner={banner}
        left={<Statement q={q} />}
        editor={
          <div className="flex h-full flex-col bg-raised">
            <div className="flex h-11 shrink-0 items-center gap-2 border-b border-rule bg-paper px-3">
              <code className="font-mono text-[13px] text-graphite">{path}</code>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  void confirmDialog({ title: 'Replace your code with the starter?', body: 'What you have written here is replaced.', confirmLabel: 'Replace', danger: true }).then((ok) => ok && onChange(q.starter))
                }}
              >
                Reset
              </Button>
              <div className="ml-auto">
                <ReactTestRunner
                  codeVersion={code}
                  label="Submit"
                  onResults={(r) => {
                    setResults(r)
                    const solved = r.length > 0 && r.every((x) => x.pass)
                    recordFeAttempt('hook', q.slug, solved, { code: { js: code } })
                  }}
                />
              </div>
            </div>
            <div className="min-h-0 flex-1">
              <SyncedEditor path={path} code={code} onChange={onChange} />
            </div>
          </div>
        }
        results={
          <div className="h-full overflow-y-auto bg-paper p-4">
            {!online && (
              <p className="mb-3 rounded-md border border-dashed border-rule bg-sunken px-3 py-2 text-[13px] text-graphite">
                Hook tests run in CodeSandbox's bundler and need a connection. Keep writing; your code is saved and you can submit once you're back online.
              </p>
            )}
            <Results results={results} running={false} />
            {results && results.length > 0 && results.every((r) => r.pass) && <SolvedPanel className="mt-4" itemKey={`hook:${q.slug}`} />}
          </div>
        }
      />
    </SandpackProvider>
  )
}
