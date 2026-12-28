import { ClientOnly } from '@tanstack/react-router'
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import Split from '../components/Split'
import { useTabParam } from '../items/nav'
import { Button, cx, DifficultyText, Spinner } from '../components/ui'
import type { Difficulty, Frequency } from '../lib/contentTypes'
import type { TestResult } from '../lib/testRunner'

// Shared two-pane layout for the frontend workspaces (JS, hooks, types):
// statement tabs on the left, editor and results on the right.

export function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia('(min-width: 1024px)')
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => matchMedia('(min-width: 1024px)').matches,
    () => true,
  )
}

export function FrequencyLabel({ value }: { value: Frequency }) {
  if (value !== 'high') return null
  return <span className="rounded bg-mark px-1.5 text-xs leading-5 text-mark-ink">Asked often</span>
}

export function ItemHeader({ title, difficulty, frequency, extra }: { title: string; difficulty: Difficulty; frequency: Frequency; extra?: ReactNode }) {
  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
      <div className="mt-2 mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <DifficultyText value={difficulty} />
        <FrequencyLabel value={frequency} />
        {extra}
      </div>
    </>
  )
}

export function Hints({ hints, storageKey }: { hints: string[]; storageKey: string }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    try {
      setShown(Number(sessionStorage.getItem(storageKey) ?? 0))
    } catch {
      // ignore
    }
  }, [storageKey])
  if (!hints.length) return null
  return (
    <section className="mt-8 border-t border-rule pt-5" aria-labelledby="hints-h">
      <h2 id="hints-h" className="text-[15px] font-semibold">
        Hints
      </h2>
      <ol className="mt-2 space-y-2">
        {hints.slice(0, shown).map((h, i) => (
          <li key={i} className="rounded-md border-l-2 border-mark bg-sunken px-3 py-2 text-sm">
            {h}
          </li>
        ))}
      </ol>
      {shown < hints.length && (
        <Button
          size="sm"
          variant="ghost"
          className="mt-2 -ml-2"
          onClick={() => {
            setShown(shown + 1)
            try {
              sessionStorage.setItem(storageKey, String(shown + 1))
            } catch {
              // ignore
            }
          }}
        >
          Show hint {shown + 1} of {hints.length}
        </Button>
      )}
    </section>
  )
}

export interface PaneTab {
  id: string
  label: string
  render: () => ReactNode
}

export function TabbedPane({ tabs, onClose, className }: { tabs: PaneTab[]; onClose?: () => void; className?: string }) {
  const [active, setActive] = useTabParam(tabs[0]?.id ?? 'problem')
  const tab = tabs.find((t) => t.id === active) ?? tabs[0]
  return (
    <div className={cx('flex h-full flex-col bg-paper', className)}>
      <div role="tablist" className="pb-tabs flex shrink-0 items-center gap-1 overflow-x-auto border-b border-rule px-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab?.id === t.id}
            onClick={() => setActive(t.id)}
            className={cx('-mb-px border-b-2 px-2.5 py-2.5 text-sm whitespace-nowrap', tab?.id === t.id ? 'border-transparent font-semibold text-ink' : 'border-transparent text-graphite hover:text-ink')}
          >
            {t.label}
          </button>
        ))}
        {onClose && (
          <button type="button" onClick={onClose} className="ml-auto self-center rounded-md p-1 text-graphite hover:bg-sunken hover:text-ink" aria-label="Hide panel" title="Hide panel (⌘B)">
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <rect x="3" y="4" width="14" height="12" rx="2" />
              <path d="M8 4v12M12 8l-2 2 2 2" />
            </svg>
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 lg:px-6">{tab?.render()}</div>
    </div>
  )
}

// Statement on the left; editor over results on the right. On phones they stack.
export function WorkspaceLayout({
  left,
  editor,
  results,
  banner,
  title,
  editorSplit = { storageKey: 'pb-fe-split-editor', initial: 0.6 },
}: {
  left: ReactNode
  editor: ReactNode
  results: ReactNode
  banner?: ReactNode
  title: string
  editorSplit?: { storageKey: string; initial: number }
}) {
  const wide = useWide()
  const [open, setOpen] = useState(true)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Bold in a rich-text editor (Notes) handles ⌘B itself and marks it handled.
      if (e.defaultPrevented) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const right = (
    <ClientOnly fallback={<Spinner label="Loading editor" />}>
      <Split direction="column" storageKey={editorSplit.storageKey} initial={editorSplit.initial} min={0.2} max={0.85} className="h-full" first={editor} second={results} />
    </ClientOnly>
  )

  if (!wide) {
    return (
      <div>
        {banner}
        <div className="border-b border-rule">{left}</div>
        <ClientOnly fallback={<Spinner label="Loading editor" />}>
          <div className="h-[60vh] border-b border-rule">{editor}</div>
          <div className="min-h-[40vh]">{results}</div>
        </ClientOnly>
      </div>
    )
  }
  if (!open) {
    return (
      <div className="flex h-full flex-col">
        {banner}
        <div className="flex min-h-0 flex-1">
          <div className="flex w-9 shrink-0 flex-col items-center border-r border-rule bg-paper pt-2">
            <button type="button" onClick={() => setOpen(true)} className="rounded-md p-1 text-graphite hover:bg-sunken hover:text-ink" aria-label="Show panel" title="Show panel (⌘B)">
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <rect x="3" y="4" width="14" height="12" rx="2" />
                <path d="M8 4v12M11 8l2 2-2 2" />
              </svg>
            </button>
            <span className="mt-3 text-[11px] font-medium text-graphite [writing-mode:vertical-rl]">{title}</span>
          </div>
          <div className="min-w-0 flex-1">{right}</div>
        </div>
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col">
      {banner}
      <Split direction="row" storageKey="pb-fe-split-main" initial={0.42} min={0.25} max={0.7} className="min-h-0 flex-1" first={<CloseContext.Provider value={() => setOpen(false)}>{left}</CloseContext.Provider>} second={right} />
    </div>
  )
}

const CloseContext = createContext<(() => void) | undefined>(undefined)
export const usePanelClose = () => useContext(CloseContext)

export function Locked({ onReveal, what = 'solution' }: { onReveal: () => void; what?: string }) {
  // Opening it early brings the question back for review tomorrow.
  return (
    <div className="max-w-md rounded-lg border border-dashed border-rule-strong p-5">
      <h2 className="font-semibold">Solve it first</h2>
      <p className="mt-1 text-sm text-graphite">The {what} unlocks once you solve it. Open it now if you're stuck; the question will come back for review tomorrow.</p>
      <Button className="mt-4" onClick={onReveal}>
        Show the {what}
      </Button>
    </div>
  )
}

// Pass/fail list for a Testing Library run (hooks, UI questions).
export function TestResults({ results, idle }: { results: TestResult[] | null; idle: ReactNode }) {
  if (!results) return <p className="text-sm text-graphite">{idle}</p>
  const passed = results.filter((r) => r.pass).length
  const allPass = results.length > 0 && passed === results.length
  return (
    <div className="space-y-3">
      <div className="flex items-baseline gap-4">
        <h3 className={cx('text-lg font-bold', allPass ? 'text-pass' : 'text-fail')}>{allPass ? 'All tests passed' : results.length ? `${results.length - passed} failing` : 'No tests ran'}</h3>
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
