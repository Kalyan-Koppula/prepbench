import Editor from '@monaco-editor/react'
import { useEffect, useRef, useState } from 'react'
import { SandpackLayout, SandpackPreview, SandpackProvider, useSandpack } from '@codesandbox/sandpack-react'
import type { Question } from '../content/questions'
import { getProgress, saveProgress, type ProgressStatus } from '../lib/progress'
import CodeBlock from './CodeBlock'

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

function ReactWorkspace({
  code,
  onChange,
  paneView,
}: {
  code: string
  onChange: (value: string) => void
  paneView: PaneView
}) {
  const showCode = paneView !== 'preview'
  const showPreview = paneView !== 'code'
  const paneHeight = paneView === 'split' ? 'h-80' : 'h-125'

  return (
    <SandpackProvider template="react" theme="dark" files={{ '/App.js': code }}>
      <div className={`flex flex-col gap-3 md:grid md:h-105 ${paneView === 'split' ? 'md:grid-cols-2' : 'md:grid-cols-1'}`}>
        {showCode && (
          <div
            className={`order-2 ${paneHeight} overflow-hidden rounded-md border border-neutral-200 md:order-1 md:h-full dark:border-neutral-800`}
          >
            <ReactSyncEditor code={code} onChange={onChange} />
          </div>
        )}
        {showPreview && (
          <SandpackLayout className={`order-1 ${paneHeight} md:order-2 md:h-full`}>
            <SandpackPreview showOpenInCodeSandbox={false} showRefreshButton />
          </SandpackLayout>
        )}
      </div>
    </SandpackProvider>
  )
}

function VanillaWorkspace({
  code,
  onChange,
  paneView,
}: {
  code: string
  onChange: (value: string) => void
  paneView: PaneView
}) {
  const [preview, setPreview] = useState(code)
  const timeoutRef = useRef<number | undefined>(undefined)
  const showCode = paneView !== 'preview'
  const showPreview = paneView !== 'code'
  const paneHeight = paneView === 'split' ? 'h-80' : 'h-125'

  useEffect(() => {
    window.clearTimeout(timeoutRef.current)
    timeoutRef.current = window.setTimeout(() => setPreview(code), 500)
    return () => window.clearTimeout(timeoutRef.current)
  }, [code])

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
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setPreview(code)}
              className="rounded-md border border-neutral-300 px-3 py-1 text-xs font-medium hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
            >
              Run
            </button>
          </div>
          <iframe
            title="vanilla preview"
            srcDoc={preview}
            sandbox="allow-scripts"
            className="h-full w-full rounded-md border border-neutral-200 bg-white dark:border-neutral-800"
          />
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

export default function QuestionWorkspace({ question }: { question: Question }) {
  const initial = getProgress(question.id)
  const [mode, setMode] = useState<Mode>('react')
  const [paneView, setPaneView] = useState<PaneView>('split')
  const [reactCode, setReactCode] = useState(initial.reactCode ?? question.starterReact)
  const [vanillaCode, setVanillaCode] = useState(initial.vanillaCode ?? question.starterVanilla)
  const [status, setStatus] = useState<ProgressStatus>(initial.status)
  const [solutionRevealed, setSolutionRevealed] = useState(initial.solutionRevealed)
  const [confirmingReveal, setConfirmingReveal] = useState(false)

  function updateReactCode(value: string) {
    setReactCode(value)
    const nextStatus = status === 'not-started' ? 'in-progress' : status
    setStatus(nextStatus)
    saveProgress({ questionId: question.id, reactCode: value, status: nextStatus })
  }

  function updateVanillaCode(value: string) {
    setVanillaCode(value)
    const nextStatus = status === 'not-started' ? 'in-progress' : status
    setStatus(nextStatus)
    saveProgress({ questionId: question.id, vanillaCode: value, status: nextStatus })
  }

  function toggleSolved() {
    const next: ProgressStatus = status === 'solved' ? 'in-progress' : 'solved'
    setStatus(next)
    saveProgress({ questionId: question.id, status: next })
  }

  function revealSolution() {
    setSolutionRevealed(true)
    setConfirmingReveal(false)
    saveProgress({ questionId: question.id, solutionRevealed: true })
  }

  function hideSolution() {
    setSolutionRevealed(false)
    saveProgress({ questionId: question.id, solutionRevealed: false })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-md border border-neutral-300 text-sm dark:border-neutral-700">
            {(['react', 'vanilla'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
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

          {!solutionRevealed && (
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
          <button
            type="button"
            onClick={toggleSolved}
            className="rounded-md border border-neutral-300 px-3 py-1 font-medium hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            {status === 'solved' ? 'Unmark solved' : 'Mark as solved'}
          </button>
        </div>
      </div>

      {!solutionRevealed && mode === 'react' && (
        <ReactWorkspace code={reactCode} onChange={updateReactCode} paneView={paneView} />
      )}
      {!solutionRevealed && mode === 'vanilla' && (
        <VanillaWorkspace code={vanillaCode} onChange={updateVanillaCode} paneView={paneView} />
      )}

      {solutionRevealed && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400">React solution</p>
            <CodeBlock code={question.solutionReact} language="jsx" />
          </div>
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400">Vanilla solution</p>
            <CodeBlock code={question.solutionVanilla} language="html" />
          </div>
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
