import { Editor } from '../lib/monaco'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  SandpackLayout,
  SandpackPreview,
  SandpackProvider,
  SandpackTests,
  useSandpack,
} from '@codesandbox/sandpack-react'
import { applyTestRun, REVEAL_SOLUTION_AFTER, type ProgressStatus, type ProgressStore } from '../lib/progress'
import { allPassed, runFunctionTests, runVanillaTests, type TestResult } from '../lib/testRunner'
import { useOnline } from '../lib/network'
import { requireOnline } from '../lib/offline'
import CodeBlock from './CodeBlock'

// Anything the workspace can host: a question, a primitive, later a kata.
// An empty starter hides that mode; tests are optional per mode.
export interface Exercise {
  id: string
  starterReact: string
  starterVanilla: string
  solutionReact: string
  solutionVanilla: string
  testsReact?: string
  testsVanilla?: string
  hints?: string[]
  // 'iframe' (default): vanilla code is an HTML document run in a preview.
  // 'function': plain JS with no DOM, tested directly (Section 11.3).
  vanillaRunner?: 'iframe' | 'function'
  // Language the vanilla solution is displayed in.
  solutionVanillaLanguage?: 'html' | 'javascript'
}

type Mode = 'react' | 'vanilla'
type PaneView = 'split' | 'code' | 'preview'

const paneViewLabel: Record<PaneView, string> = {
  split: 'Split',
  code: 'Expand code',
  preview: 'Expand preview',
}

const editorOptions = {
  minimap: { enabled: false },
  fontSize: 13,
  scrollBeyondLastLine: false,
}

// Imported into every React test file so testsReact can use the Testing
// Library API and the user's component (the default export of /App.js).
const REACT_TEST_PREAMBLE = `import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import App from "./App";
`

// Hoisted so the provider sees a stable object: a new customSetup on every
// render makes Sandpack re-initialize its clients, aborting any test run.
export const REACT_TEST_SETUP = {
  dependencies: {
    '@testing-library/react': '^16.3.0',
    '@testing-library/dom': '^10.4.0',
    '@testing-library/jest-dom': '^6.6.3',
  },
}

function ReactSyncEditor({ code, onChange }: { code: string; onChange: (value: string) => void }) {
  const { sandpack } = useSandpack()

  return (
    <Editor
      height="100%"
      language="javascript"
      value={code}
      theme="vs-dark"
      onChange={(value) => {
        const next = value ?? ''
        onChange(next)
        sandpack.updateFile('/App.js', next)
      }}
      options={editorOptions}
    />
  )
}

function TestResultsPanel({ results }: { results: TestResult[] | null }) {
  if (!results) return null
  const passing = results.filter((r) => r.pass).length

  return (
    <div className="rounded-md border border-neutral-200 p-3 text-sm dark:border-neutral-800">
      <p className={`font-medium ${allPassed(results) ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
        {results.length === 0 ? 'No tests ran.' : `${passing}/${results.length} tests passing`}
      </p>
      <ul className="mt-2 space-y-1">
        {results.map((r, i) => (
          <li key={`${r.name}-${i}`} className="flex gap-2">
            <span className={r.pass ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              {r.pass ? '✓' : '✗'}
            </span>
            <span className="text-neutral-700 dark:text-neutral-300">
              {r.name}
              {r.error && <span className="block font-mono text-xs text-neutral-500 dark:text-neutral-400">{r.error}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RunTestsButton({ onClick, disabled, dim, label = 'Run tests' }: { onClick: () => void; disabled?: boolean; dim?: boolean; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-disabled={dim || undefined}
      className={`rounded-md bg-neutral-900 px-3 py-1 text-xs font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900 ${dim ? 'opacity-50' : ''}`}
    >
      {label}
    </button>
  )
}

// Structural copy of Sandpack's (unexported) spec shape passed to onComplete.
interface SandpackTestCase {
  name: string
  status: string
  errors: { message?: string }[]
}
interface SandpackDescribe {
  name: string
  tests: Record<string, SandpackTestCase>
  describes: Record<string, SandpackDescribe>
  error?: { message?: string }
}

function flattenSpecs(specs: Record<string, SandpackDescribe>): TestResult[] {
  const out: TestResult[] = []
  function walk(block: SandpackDescribe, prefix: string[]) {
    for (const t of Object.values(block.tests)) {
      out.push({ name: [...prefix, t.name].join(' › '), pass: t.status === 'pass', error: t.errors[0]?.message })
    }
    for (const d of Object.values(block.describes)) walk(d, [...prefix, d.name])
  }
  for (const spec of Object.values(specs)) {
    if (spec.error) out.push({ name: 'Test file', pass: false, error: spec.error.message })
    walk(spec, [])
  }
  return out
}

type ReactTestRunnerProps = { onResults: (results: TestResult[]) => void; codeVersion?: unknown; label?: string }

// Sandpack bundles in CodeSandbox's cloud, so offline the runner never mounts
// (it would hang on "Loading tests…"); the button explains instead.
export function ReactTestRunner(props: ReactTestRunnerProps) {
  const online = useOnline()
  if (online) return <SandpackTestRunner {...props} />
  return <RunTestsButton dim onClick={() => requireOnline('Running React tests')} label={`${props.label ?? 'Run tests'} · offline`} />
}

// Shown in place of the Sandpack preview while offline.
export function SandboxOffline({ onUseVanilla }: { onUseVanilla?: () => void }) {
  return (
    <div className="grid h-full place-items-center rounded-md border border-dashed border-rule bg-sunken p-6 text-center text-sm">
      <div className="max-w-xs">
        <p className="font-semibold text-ink">React preview needs a connection</p>
        <p className="mt-1 text-graphite">
          The React sandbox is bundled by CodeSandbox online. You can keep writing code; it is saved and runs once you are back online.
        </p>
        {onUseVanilla && (
          <button type="button" onClick={onUseVanilla} className="mt-3 rounded-md border border-rule-strong px-3 py-1 text-xs font-semibold hover:bg-raised">
            Switch to Vanilla JS (works offline)
          </button>
        )}
      </div>
    </div>
  )
}

// Runs /App.test.js through Sandpack's client-side jest (Section 11.2).
// SandpackTests owns the jest client; watch mode is off so tests only run on
// an explicit click, which is what stuck-detection counts.
function SandpackTestRunner({ onResults, codeVersion, label = 'Run tests' }: ReactTestRunnerProps) {
  const { sandpack, listen } = useSandpack()
  const [ready, setReady] = useState(false)
  const [running, setRunning] = useState(false)
  const onResultsRef = useRef(onResults)
  // A run that the jest client drops or abandons because it re-initializes
  // (it does so after every file update) stays pending and is re-dispatched
  // once the client reports it's ready again.
  const pendingRunRef = useRef(false)
  const timeoutRef = useRef<number | undefined>(undefined)
  // After an edit the test client re-bundles; a run dispatched before it
  // reports ready again would test the previous code. Mark the bundle stale on
  // every edit and hold runs until `initialize_tests` (or a fallback timeout).
  const staleRef = useRef(false)
  const staleTimerRef = useRef<number | undefined>(undefined)
  const firstVersionRef = useRef(true)
  useEffect(() => {
    if (firstVersionRef.current) {
      firstVersionRef.current = false
      return
    }
    staleRef.current = true
  }, [codeVersion])

  useEffect(() => {
    onResultsRef.current = onResults
  }, [onResults])

  useEffect(() => {
    function dispatchRun() {
      const client = Object.values(sandpack.clients).find((c) => c.iframe?.title === 'Sandpack Tests')
      client?.dispatch({ type: 'run-all-tests' })
    }
    const unsubscribe = listen((message) => {
      if (message.type !== 'test') return
      if (message.event === 'initialize_tests') setReady(true)
      // `initialize_tests` comes on first load; after an edit the client
      // re-bundles and announces `test_count` instead.
      if (message.event === 'initialize_tests' || (message.event === 'test_count' && staleRef.current)) {
        staleRef.current = false
        window.clearTimeout(staleTimerRef.current)
        if (pendingRunRef.current) dispatchRun()
      }
      if (message.event === 'total_test_end') pendingRunRef.current = false
    })
    return () => {
      unsubscribe()
      window.clearTimeout(timeoutRef.current)
      window.clearTimeout(staleTimerRef.current)
    }
  }, [listen, sandpack.clients])

  function run() {
    const client = Object.values(sandpack.clients).find((c) => c.iframe?.title === 'Sandpack Tests')
    if (!client) return
    setRunning(true)
    pendingRunRef.current = true
    if (staleRef.current) {
      // Wait for the re-bundle; dispatch anyway if it never announces itself.
      window.clearTimeout(staleTimerRef.current)
      staleTimerRef.current = window.setTimeout(() => {
        staleRef.current = false
        if (pendingRunRef.current) client.dispatch({ type: 'run-all-tests' })
      }, 8000)
    } else {
      client.dispatch({ type: 'run-all-tests' })
    }
    // Never leave the button stuck if the runner goes quiet; the attempt
    // simply isn't counted.
    window.clearTimeout(timeoutRef.current)
    timeoutRef.current = window.setTimeout(() => {
      pendingRunRef.current = false
      setRunning(false)
    }, 60000)
  }

  return (
    <>
      <RunTestsButton onClick={run} disabled={!ready || running} label={ready ? (running ? 'Running…' : label) : 'Loading tests…'} />
      <SandpackTests
        style={{ display: 'none' }}
        watchMode={false}
        hideTestsAndSupressLogs
        onComplete={(specs) => {
          // onComplete fires inside SandpackTests' state updater; defer so the
          // parent's state update doesn't happen mid-render.
          setTimeout(() => {
            window.clearTimeout(timeoutRef.current)
            setRunning(false)
            onResultsRef.current(flattenSpecs(specs as unknown as Record<string, SandpackDescribe>))
          })
        }}
      />
    </>
  )
}

function ReactWorkspace({
  code,
  onChange,
  paneView,
  tests,
  onTestResults,
  onUseVanilla,
}: {
  code: string
  onChange: (value: string) => void
  paneView: PaneView
  tests?: string
  onTestResults: (results: TestResult[], code: string) => void
  onUseVanilla?: () => void
}) {
  const online = useOnline()
  const showCode = paneView !== 'preview'
  const showPreview = paneView !== 'code'
  const paneHeight = paneView === 'split' ? 'h-80' : 'h-125'
  const codeRef = useRef(code)

  useEffect(() => {
    codeRef.current = code
  }, [code])

  const files = useMemo(() => {
    const next: Record<string, string> = { '/App.js': code }
    if (tests) next['/App.test.js'] = `${REACT_TEST_PREAMBLE}\n${tests}`
    return next
  }, [code, tests])

  return (
    <SandpackProvider
      template="react"
      theme="dark"
      files={files}
      customSetup={tests ? REACT_TEST_SETUP : undefined}
    >
      <div className={`flex flex-col gap-3 md:grid md:h-105 ${paneView === 'split' ? 'md:grid-cols-2' : 'md:grid-cols-1'}`}>
        {showCode && (
          <div
            className={`order-2 ${paneHeight} overflow-hidden rounded-md border border-neutral-200 md:order-1 md:h-full dark:border-neutral-800`}
          >
            <ReactSyncEditor code={code} onChange={onChange} />
          </div>
        )}
        {showPreview &&
          (online ? (
            <SandpackLayout className={`order-1 ${paneHeight} md:order-2 md:h-full`}>
              <SandpackPreview showOpenInCodeSandbox={false} showRefreshButton />
            </SandpackLayout>
          ) : (
            <div className={`order-1 ${paneHeight} md:order-2 md:h-full`}>
              <SandboxOffline onUseVanilla={onUseVanilla} />
            </div>
          ))}
      </div>
      {tests && (
        <div className="mt-3 flex justify-end">
          <ReactTestRunner codeVersion={code} onResults={(results) => onTestResults(results, codeRef.current)} />
        </div>
      )}
    </SandpackProvider>
  )
}

function VanillaWorkspace({
  code,
  onChange,
  paneView,
  tests,
  onTestResults,
}: {
  code: string
  onChange: (value: string) => void
  paneView: PaneView
  tests?: string
  onTestResults: (results: TestResult[], code: string) => void
}) {
  const [preview, setPreview] = useState(code)
  const [runKey, setRunKey] = useState(0)
  const timeoutRef = useRef<number | undefined>(undefined)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const pendingTestRef = useRef<string | null>(null)
  const showCode = paneView !== 'preview'
  const showPreview = paneView !== 'code'
  const paneHeight = paneView === 'split' ? 'h-80' : 'h-125'

  useEffect(() => {
    window.clearTimeout(timeoutRef.current)
    timeoutRef.current = window.setTimeout(() => setPreview(code), 500)
    return () => window.clearTimeout(timeoutRef.current)
  }, [code])

  // Tests need a fresh document built from the latest code: remount the
  // iframe, then run once it has loaded (inline scripts have executed).
  function runTests() {
    window.clearTimeout(timeoutRef.current)
    pendingTestRef.current = code
    setPreview(code)
    setRunKey((k) => k + 1)
  }

  async function handleLoad() {
    const codeUnderTest = pendingTestRef.current
    const doc = iframeRef.current?.contentDocument
    if (codeUnderTest === null || !tests) return
    pendingTestRef.current = null
    const results = doc
      ? await runVanillaTests(doc, tests)
      : [{ name: 'Test harness', pass: false, error: 'Cannot access the preview document.' }]
    onTestResults(results, codeUnderTest)
  }

  return (
    <div className={`flex flex-col gap-3 md:grid md:h-105 ${paneView === 'split' ? 'md:grid-cols-2' : 'md:grid-cols-1'}`}>
      {showCode && (
        <div
          className={`order-2 ${paneHeight} overflow-hidden rounded-md border border-neutral-200 md:order-1 md:h-full dark:border-neutral-800`}
        >
          <Editor
            height="100%"
            language="html"
            value={code}
            theme="vs-dark"
            onChange={(value) => onChange(value ?? '')}
            options={editorOptions}
          />
        </div>
      )}
      {showPreview && (
        <div className={`order-1 flex ${paneHeight} flex-col gap-2 md:order-2 md:h-full`}>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPreview(code)}
              className="rounded-md border border-neutral-300 px-3 py-1 text-xs font-medium hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
            >
              Run
            </button>
            {tests && <RunTestsButton onClick={runTests} />}
          </div>
          {/* allow-same-origin is required: with allow-scripts alone the
              srcDoc document gets an opaque origin and the parent-side test
              harness can't read contentDocument (Section 11.1).
              allow-forms lets form-based exercises submit. */}
          <iframe
            key={runKey}
            ref={iframeRef}
            title="vanilla preview"
            srcDoc={preview}
            sandbox="allow-scripts allow-same-origin allow-forms"
            onLoad={handleLoad}
            className="h-full w-full rounded-md border border-neutral-200 bg-white dark:border-neutral-800"
          />
        </div>
      )}
    </div>
  )
}

// Plain-JS exercises with no DOM (function primitives, Utility Lab katas).
function FunctionWorkspace({
  code,
  onChange,
  tests,
  onTestResults,
}: {
  code: string
  onChange: (value: string) => void
  tests?: string
  onTestResults: (results: TestResult[], code: string) => void
}) {
  const [running, setRunning] = useState(false)

  async function runTests() {
    if (!tests) return
    setRunning(true)
    const codeUnderTest = code
    const results = await runFunctionTests(codeUnderTest, tests)
    setRunning(false)
    onTestResults(results, codeUnderTest)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="h-80 overflow-hidden rounded-md border border-neutral-200 dark:border-neutral-800">
        <Editor
          height="100%"
          language="javascript"
          value={code}
          theme="vs-dark"
          onChange={(value) => onChange(value ?? '')}
          options={editorOptions}
        />
      </div>
      {tests && (
        <div className="flex justify-end">
          <RunTestsButton onClick={runTests} disabled={running} label={running ? 'Running…' : 'Run tests'} />
        </div>
      )}
    </div>
  )
}

const statusLabel: Record<ProgressStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  solved: 'Solved',
}

export default function ExerciseWorkspace({ exercise, store }: { exercise: Exercise; store: ProgressStore }) {
  const initial = store.getProgress(exercise.id)
  const hints = exercise.hints ?? []
  const modes = (['react', 'vanilla'] as const).filter((m) =>
    m === 'react' ? exercise.starterReact !== '' : exercise.starterVanilla !== '',
  )
  const isFunctionExercise = exercise.vanillaRunner === 'function'
  const [mode, setMode] = useState<Mode>(modes[0] ?? 'react')
  const [paneView, setPaneView] = useState<PaneView>('split')
  const [reactCode, setReactCode] = useState(initial.reactCode ?? exercise.starterReact)
  const [vanillaCode, setVanillaCode] = useState(initial.vanillaCode ?? exercise.starterVanilla)
  const [status, setStatus] = useState<ProgressStatus>(initial.status)
  const [solutionRevealed, setSolutionRevealed] = useState(initial.solutionRevealed)
  const [confirmingReveal, setConfirmingReveal] = useState(false)
  const [failedRunCount, setFailedRunCount] = useState(initial.failedRunCount)
  const [hintsShown, setHintsShown] = useState(initial.hintsShown)
  const [testResults, setTestResults] = useState<TestResult[] | null>(null)
  const lastFailedCodeRef = useRef<string | null>(null)

  const modeTests = mode === 'react' ? exercise.testsReact : exercise.testsVanilla
  const hasTests = Boolean(modeTests)
  const showPaneToggle = !solutionRevealed && !(mode === 'vanilla' && isFunctionExercise)

  function updateReactCode(value: string) {
    setReactCode(value)
    const nextStatus = status === 'not-started' ? 'in-progress' : status
    setStatus(nextStatus)
    store.saveProgress({ questionId: exercise.id, reactCode: value, status: nextStatus })
  }

  function updateVanillaCode(value: string) {
    setVanillaCode(value)
    const nextStatus = status === 'not-started' ? 'in-progress' : status
    setStatus(nextStatus)
    store.saveProgress({ questionId: exercise.id, vanillaCode: value, status: nextStatus })
  }

  function handleTestResults(results: TestResult[], codeUnderTest: string) {
    setTestResults(results)
    const passed = allPassed(results)
    // Re-running the same failing code isn't a new attempt, so it doesn't
    // escalate stuck-detection; any edit makes the next failure count.
    if (!passed && codeUnderTest === lastFailedCodeRef.current) return
    lastFailedCodeRef.current = passed ? null : codeUnderTest
    const update = applyTestRun(
      { questionId: exercise.id, status, solutionRevealed, failedRunCount, hintsShown },
      passed,
      hints.length,
    )
    if (update.status) setStatus(update.status)
    if (update.failedRunCount !== undefined) setFailedRunCount(update.failedRunCount)
    if (update.hintsShown !== undefined) setHintsShown(update.hintsShown)
    store.saveProgress({ questionId: exercise.id, ...update })
  }

  function showNextHint() {
    const next = Math.min(hintsShown + 1, hints.length)
    setHintsShown(next)
    store.saveProgress({ questionId: exercise.id, hintsShown: next })
  }

  function toggleSolved() {
    const next: ProgressStatus = status === 'solved' ? 'in-progress' : 'solved'
    setStatus(next)
    store.saveProgress({ questionId: exercise.id, status: next })
  }

  function revealSolution() {
    setSolutionRevealed(true)
    setConfirmingReveal(false)
    store.saveProgress({ questionId: exercise.id, solutionRevealed: true })
  }

  function hideSolution() {
    setSolutionRevealed(false)
    store.saveProgress({ questionId: exercise.id, solutionRevealed: false })
  }

  const solutionPanes = [
    exercise.solutionReact && { label: 'React solution', code: exercise.solutionReact, language: 'jsx' as const },
    exercise.solutionVanilla && {
      label: 'Vanilla solution',
      code: exercise.solutionVanilla,
      language: exercise.solutionVanillaLanguage ?? ('html' as const),
    },
  ].filter((p): p is Exclude<typeof p, ''> => p !== '')

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {modes.length > 1 && (
            <div className="flex overflow-hidden rounded-md border border-neutral-300 text-sm dark:border-neutral-700">
              {modes.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m)
                    setTestResults(null)
                  }}
                  className={`px-3 py-1 ${
                    mode === m
                      ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                      : 'text-neutral-600 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-900'
                  }`}
                >
                  {m === 'react' ? 'React' : 'Vanilla JS'}
                </button>
              ))}
            </div>
          )}

          {showPaneToggle && (
            <div className="flex overflow-hidden rounded-md border border-neutral-300 text-sm dark:border-neutral-700">
              {(['split', 'code', 'preview'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setPaneView(v)}
                  aria-pressed={paneView === v}
                  className={`px-3 py-1 ${
                    paneView === v
                      ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                      : 'text-neutral-600 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-900'
                  }`}
                >
                  {paneViewLabel[v]}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 text-sm">
          <span className="text-neutral-500 dark:text-neutral-400">{statusLabel[status]}</span>
          {/* Passing tests is the primary "solved" signal (Section 11.5); the
              manual toggle stays only where this mode has no tests yet. */}
          {!hasTests && (
            <button
              type="button"
              onClick={toggleSolved}
              className="rounded-md border border-neutral-300 px-3 py-1 font-medium hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
            >
              {status === 'solved' ? 'Unmark solved' : 'Mark as solved'}
            </button>
          )}
        </div>
      </div>

      {!solutionRevealed && mode === 'react' && (
        <ReactWorkspace
          code={reactCode}
          onChange={updateReactCode}
          paneView={paneView}
          tests={exercise.testsReact}
          onTestResults={handleTestResults}
          onUseVanilla={
            modes.includes('vanilla')
              ? () => {
                  setMode('vanilla')
                  setTestResults(null)
                }
              : undefined
          }
        />
      )}
      {!solutionRevealed && mode === 'vanilla' && !isFunctionExercise && (
        <VanillaWorkspace
          code={vanillaCode}
          onChange={updateVanillaCode}
          paneView={paneView}
          tests={exercise.testsVanilla}
          onTestResults={handleTestResults}
        />
      )}
      {!solutionRevealed && mode === 'vanilla' && isFunctionExercise && (
        <FunctionWorkspace
          code={vanillaCode}
          onChange={updateVanillaCode}
          tests={exercise.testsVanilla}
          onTestResults={handleTestResults}
        />
      )}

      {!solutionRevealed && <TestResultsPanel results={testResults} />}

      {hints.length > 0 && (hintsShown > 0 || !solutionRevealed) && (
        <div className="flex flex-col gap-2 text-sm">
          {hints.slice(0, hintsShown).map((hint, i) => (
            <p
              key={hint}
              className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <span className="font-medium">Hint {i + 1}: </span>
              {hint}
            </p>
          ))}
          {!solutionRevealed && hintsShown < hints.length && (
            <button
              type="button"
              onClick={showNextHint}
              className="self-start text-neutral-500 underline hover:text-neutral-900 dark:hover:text-neutral-100"
            >
              {hintsShown === 0 ? 'Show a hint' : 'Show next hint'}
            </button>
          )}
        </div>
      )}

      {!solutionRevealed && failedRunCount >= REVEAL_SOLUTION_AFTER && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sky-300 bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
          <span>Stuck after {failedRunCount} failed runs? Compare against the model solution.</span>
          <button
            type="button"
            onClick={revealSolution}
            className="rounded-md bg-sky-700 px-3 py-1 font-medium text-white dark:bg-sky-300 dark:text-sky-950"
          >
            Reveal solution
          </button>
        </div>
      )}

      {solutionRevealed && (
        <div className={`grid grid-cols-1 gap-4 ${solutionPanes.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {solutionPanes.map((pane) => (
            <div key={pane.label}>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400">{pane.label}</p>
              <CodeBlock code={pane.code} language={pane.language} />
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end">
        {solutionRevealed ? (
          <button
            type="button"
            onClick={hideSolution}
            className="text-sm text-neutral-500 underline hover:text-neutral-900 dark:hover:text-neutral-100"
          >
            Hide solution
          </button>
        ) : confirmingReveal ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-neutral-600 dark:text-neutral-300">Reveal the solution? You can hide it again.</span>
            <button
              type="button"
              onClick={revealSolution}
              className="rounded-md bg-neutral-900 px-3 py-1 font-medium text-white dark:bg-neutral-100 dark:text-neutral-900"
            >
              Reveal
            </button>
            <button
              type="button"
              onClick={() => setConfirmingReveal(false)}
              className="text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingReveal(true)}
            className="text-sm text-neutral-500 underline hover:text-neutral-900 dark:hover:text-neutral-100"
          >
            Show Solution
          </button>
        )}
      </div>
    </div>
  )
}
