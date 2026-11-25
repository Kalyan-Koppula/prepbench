import { ensureMonaco } from '../lib/monaco'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Button, cx, Kbd, Spinner } from '../components/ui'
import type { TypeChallengeData } from '../lib/contentTypes'
import { Hints, ItemHeader, Locked, TabbedPane, usePanelClose, WorkspaceLayout } from './FeLayout'
import { feKey, getFe, recordFeAttempt, saveFeCode, useFeProgress } from './progress'
import { TYPE_TEST_HELPERS } from './typeHelpers'
import { revealSolution, SolvedPanel } from '../items/ItemNav'
import { NotesPane } from '../items/NotesPane'
import { useReviews } from '../items/review'
import type { ReactNode } from 'react'
import { confirmDialog } from '../lib/dialog'

const CodeEditor = lazy(() => import('../dsa/CodeEditor'))

interface CheckResult {
  userErrors: string[]
  failures: { line: string; message: string }[]
  total: number
}

type Chain = string | { messageText: string; next?: Chain[] }
const flatten = (m: Chain): string => (typeof m === 'string' ? m : [m.messageText, ...(m.next ?? []).map(flatten)].join(' '))

// Type-checks user code + tests with the TypeScript service Monaco already runs.
async function typeCheckInEditor(slug: string, user: string, tests: string): Promise<CheckResult> {
  const monaco = await ensureMonaco()
  const tsApi = monaco.typescript
  const header = TYPE_TEST_HELPERS + '\n'
  const source = header + user + '\n\n' + tests + '\nexport {};\n'
  const testsStart = header.length + user.length + 2
  const uri = monaco.Uri.parse(`file:///typecheck/${slug}.ts`)
  const model = monaco.editor.getModel(uri) ?? monaco.editor.createModel(source, 'typescript', uri)
  model.setValue(source)
  const getWorker = await tsApi.getTypeScriptWorker()
  const worker = await getWorker(uri)
  const diags = [...(await worker.getSyntacticDiagnostics(uri.toString())), ...(await worker.getSemanticDiagnostics(uri.toString()))]
  const lineOf = (offset: number) => model.getPositionAt(offset).lineNumber
  const userErrors: string[] = []
  const failures: CheckResult['failures'] = []
  for (const d of diags) {
    const start = d.start ?? 0
    const message = flatten(d.messageText as Chain)
    if (start < testsStart) userErrors.push(`line ${lineOf(start) - lineOf(header.length) + 1}: ${message}`)
    else failures.push({ line: model.getLineContent(lineOf(start)).trim(), message })
  }
  const total = (tests.match(/Expect<|ExpectFalse<|@ts-expect-error/g) ?? []).length
  return { userErrors, failures, total }
}

function Statement({ q }: { q: TypeChallengeData }) {
  const close = usePanelClose()
  const progress = useFeProgress()
  const [revealed, setRevealed] = useState(false)
  const review = useReviews()[`type:${q.slug}`]
  const solved = progress[feKey('type', q.slug)]?.status === 'solved'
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
              <ItemHeader title={q.title} difficulty={q.difficulty} frequency={q.frequency} />
              <div className="prose" dangerouslySetInnerHTML={{ __html: q.statementHtml }} />
              <Hints hints={q.hints} storageKey={`hints:type:${q.slug}`} />
            </>
          ),
        },
        {
          id: 'tests',
          label: 'Tests',
          render: () => (
            <div>
              <p className="mb-3 text-sm text-graphite">
                <code className="font-mono">Expect&lt;Equal&lt;A, B&gt;&gt;</code> fails unless the types are identical. Lines marked <code className="font-mono">@ts-expect-error</code> must be rejected.
              </p>
              <pre className="overflow-x-auto rounded-md border border-rule bg-sunken p-3 font-mono text-[12.5px] leading-relaxed">{q.tests}</pre>
            </div>
          ),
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
                  revealSolution(`type:${q.slug}`, solved)
                }}
              />
            ),
        },
        { id: 'notes', label: 'Notes', render: () => <NotesPane itemKey={`type:${q.slug}`} prompt="Sketch the approach: which mapped, conditional or recursive types, and the edge cases (unions, readonly, never)." /> },
      ]}
    />
  )
}

export default function TypeWorkspace({ q, banner }: { q: TypeChallengeData; banner?: ReactNode }) {
  const [code, setCode] = useState(q.starter)
  const [result, setResult] = useState<CheckResult | null>(null)
  const [checking, setChecking] = useState(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    setCode(getFe('type', q.slug)?.code?.ts ?? q.starter)
    setResult(null)
  }, [q])

  const onChange = (v: string) => {
    setCode(v)
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => saveFeCode('type', q.slug, 'ts', v), 400)
  }

  const check = useCallback(async () => {
    setChecking(true)
    try {
      const r = await typeCheckInEditor(q.slug, code, q.tests)
      setResult(r)
      const solved = r.userErrors.length === 0 && r.failures.length === 0
      recordFeAttempt('type', q.slug, solved, { code: { ts: code } })
    } finally {
      setChecking(false)
    }
  }, [code, q])

  const passed = result ? result.userErrors.length === 0 && result.failures.length === 0 : false

  return (
    <WorkspaceLayout
      title={q.title}
      banner={banner}
      left={<Statement q={q} />}
      editor={
        <div className="flex h-full flex-col bg-raised">
          <div className="flex h-11 shrink-0 items-center gap-2 border-b border-rule bg-paper px-3">
            <span className="text-[13px] text-graphite">TypeScript</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void confirmDialog({ title: 'Replace your code with the starter?', body: 'What you have written here is replaced.', confirmLabel: 'Replace', danger: true }).then((ok) => ok && onChange(q.starter))
              }}
            >
              Reset
            </Button>
            <Button size="sm" variant="primary" className="ml-auto" onClick={check} disabled={checking} title="Submit: check the types (⌘↵)">
              {checking ? 'Checking…' : 'Submit'}
            </Button>
          </div>
          <div className="min-h-0 flex-1">
            <Suspense fallback={<Spinner label="Loading editor" />}>
              <CodeEditor path={`type-${q.slug}.ts`} lang="ts" value={code} onChange={onChange} onRun={check} onSubmit={check} />
            </Suspense>
          </div>
        </div>
      }
      results={
        <div className="h-full overflow-y-auto bg-paper p-4" aria-live="polite">
          {!result ? (
            <p className="text-sm text-graphite">
              The editor's TypeScript checks your type against the test cases. <Kbd>⌘</Kbd> <Kbd>↵</Kbd> submits.
            </p>
          ) : (
            <div className="space-y-3">
              <h3 className={cx('text-lg font-bold', passed ? 'text-pass' : 'text-fail')}>{passed ? 'All assertions pass' : `${result.failures.length + result.userErrors.length} problem${result.failures.length + result.userErrors.length === 1 ? '' : 's'}`}</h3>
              {result.userErrors.length > 0 && (
                <div>
                  <p className="text-sm font-medium">Errors in your code</p>
                  <pre className="mt-1 rounded-md border border-fail/40 bg-sunken px-3 py-2 font-mono text-[12.5px] whitespace-pre-wrap">{result.userErrors.join('\n')}</pre>
                </div>
              )}
              {passed && <SolvedPanel itemKey={`type:${q.slug}`} />}
              {result.failures.length > 0 && (
                <ul className="divide-y divide-rule rounded-md border border-rule">
                  {result.failures.map((f, i) => (
                    <li key={i} className="px-3 py-2 text-sm">
                      <code className="block font-mono text-[12.5px]">{f.line}</code>
                      <span className="mt-1 block text-xs text-fail">{f.message.slice(0, 400)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      }
    />
  )
}
