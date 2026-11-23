import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, cx } from '../components/ui'
import { celebrate } from '../lib/celebrate'
import { emitActivity } from './activity'
import { isCombo, useComboText } from '../lib/keys'
import { useGoToItem, useItemNav, type NavSearch } from './nav'
import { getItem, itemRoute, KIND_LABEL, type Item } from './registry'
import { previewDays, rateItem, revealItem, type Rating } from './review'

// ---------- Links ----------

export function ItemLink({ item, search, className, children, title }: { item: Item; search?: NavSearch; className?: string; children: ReactNode; title?: string }) {
  const r = itemRoute(item)
  return (
    <Link to={r.to as never} params={r.params as never} search={(search ?? {}) as never} className={className} title={title}>
      {children}
    </Link>
  )
}

// ---------- Continue where you left off ----------

const CONTINUE_KEY = 'prepbench-continue'

export interface ContinueEntry {
  key: string
  search: NavSearch
  at: number
}

export function readContinue(): Record<string, ContinueEntry> {
  try {
    return JSON.parse(localStorage.getItem(CONTINUE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

function rememberVisit(key: string, search: NavSearch) {
  const item = getItem(key)
  if (!item) return
  try {
    const all = readContinue()
    const entry = { key, search: { ...search, tab: undefined }, at: Date.now() }
    all[item.section] = entry
    all.any = entry
    localStorage.setItem(CONTINUE_KEY, JSON.stringify(all))
  } catch {
    // ignore
  }
}

// ---------- The bar on top of every item page ----------


export function ItemNavBar({ itemKey, className }: { itemKey: string; className?: string }) {
  const nav = useItemNav(itemKey)
  const go = useGoToItem()

  useEffect(() => rememberVisit(itemKey, nav.linkSearch), [itemKey, nav.linkSearch])

  // Capture phase so the combo still works while the code editor has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = isCombo(e, 'next') ? nav.next : isCombo(e, 'prev') ? nav.prev : isCombo(e, 'unsolved') ? nav.nextUnsolved : undefined
      if (!isCombo(e, 'next') && !isCombo(e, 'prev') && !isCombo(e, 'unsolved')) return
      e.preventDefault()
      e.stopPropagation()
      if (target) go(target, nav.linkSearch)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [nav, go])
  const kNext = useComboText('next')
  const kPrev = useComboText('prev')
  const kUnsolved = useComboText('unsolved')

  const step = 'inline-flex h-7 items-center gap-1 rounded-md px-2 text-[13px] text-graphite hover:bg-sunken hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent'
  return (
    <nav aria-label="Question navigation" className={cx('flex h-10 shrink-0 items-center gap-2 border-b border-rule bg-paper px-3 text-sm', className)}>
      <Link to={nav.back.to as never} params={nav.back.params as never} search={(nav.back.search ?? {}) as never} className="flex min-w-0 items-center gap-1.5 truncate rounded-md px-1.5 py-1 text-graphite hover:bg-sunken hover:text-ink" title="Back to the list (keeps your filters)">
        <svg viewBox="0 0 20 20" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M12 4l-6 6 6 6" />
        </svg>
        <span className="truncate">{nav.label}</span>
      </Link>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <button type="button" className={step} disabled={!nav.prev} onClick={() => nav.prev && go(nav.prev, nav.linkSearch)} title={nav.prev ? `Previous: ${nav.prev.title} (${kPrev})` : 'No previous item'}>
          <span aria-hidden>‹</span> <span className="hidden sm:inline">Prev</span>
        </button>
        <span className="min-w-14 text-center text-xs tabular-nums text-faint" aria-live="polite">
          {nav.position ? `${nav.position} of ${nav.total}` : `${nav.total} left`}
        </span>
        <button type="button" className={step} disabled={!nav.next} onClick={() => nav.next && go(nav.next, nav.linkSearch)} title={nav.next ? `Next: ${nav.next.title} (${kNext})` : 'End of the list'}>
          <span className="hidden sm:inline">Next</span> <span aria-hidden>›</span>
        </button>
        <button type="button" className={cx(step, 'hidden md:inline-flex')} disabled={!nav.nextUnsolved} onClick={() => nav.nextUnsolved && go(nav.nextUnsolved, nav.linkSearch)} title={nav.nextUnsolved ? `Next unsolved: ${nav.nextUnsolved.title} (${kUnsolved})` : 'Everything here is solved'}>
          Next unsolved
        </button>
      </div>
    </nav>
  )
}

// ---------- After a correct submission ----------

const RATINGS: { rating: Rating; label: string }[] = [
  { rating: 'help', label: 'Needed help' },
  { rating: 'struggled', label: 'Struggled' },
  { rating: 'clean', label: 'Clean' },
]

const daysText = (d: number) => (d === 1 ? 'tomorrow' : `in ${d} days`)

// Rating schedules the next review. Leaving without rating counts as
// "struggled", so every solve still lands in the review queue.
export function SolvedPanel({ itemKey, className }: { itemKey: string; className?: string }) {
  const item = getItem(itemKey)
  const nav = useItemNav(itemKey)
  const go = useGoToItem()
  const [rated, setRated] = useState<{ rating: Rating; days: number } | null>(null)
  const ratedRef = useRef(false)
  const panel = useRef<HTMLDivElement>(null)
  // The panel appears when a solution is accepted: celebrate from it.
  useEffect(() => {
    celebrate({ from: panel.current })
  }, [])

  const rate = (rating: Rating) => {
    if (ratedRef.current || !item) return
    ratedRef.current = true
    const outcome = rateItem(item.key, rating)
    emitActivity({ type: outcome.wasDue ? 'review' : 'solve', itemKey: item.key, difficulty: item.difficulty, rating, onTime: outcome.wasDue ? outcome.onTime : undefined })
    setRated({ rating, days: outcome.days })
  }

  useEffect(
    () => () => {
      if (!ratedRef.current && item) {
        ratedRef.current = true
        const outcome = rateItem(item.key, 'struggled')
        emitActivity({ type: outcome.wasDue ? 'review' : 'solve', itemKey: item.key, difficulty: item.difficulty, rating: 'struggled', onTime: outcome.wasDue ? outcome.onTime : undefined })
      }
    },
    // Unmount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  if (!item) return null
  const nextTarget = nav.next ?? nav.nextUnsolved
  return (
    <div ref={panel} className={cx('pb-enter rounded-lg border border-pass/40 bg-raised p-4', className)}>
      {!rated ? (
        <>
          <p className="text-sm font-medium">How did that go? It decides when this comes back for review.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {RATINGS.map((r) => (
              <Button key={r.rating} size="sm" variant={r.rating === 'clean' ? 'primary' : 'secondary'} onClick={() => rate(r.rating)}>
                {r.label} · {daysText(previewDays(item.key, r.rating))}
              </Button>
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm">
          Saved. {KIND_LABEL[item.kind]} comes back for review {daysText(rated.days)}.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-rule pt-3">
        {nextTarget ? (
          <Button
            size="sm"
            variant={rated ? 'primary' : 'secondary'}
            onClick={() => {
              if (!ratedRef.current) rate('struggled')
              go(nextTarget, nav.linkSearch)
            }}
          >
            Next: {nextTarget.title} <span aria-hidden>›</span>
          </Button>
        ) : (
          <span className="text-sm text-graphite">That was the last one here.</span>
        )}
        {nav.nextUnsolved && nav.nextUnsolved !== nextTarget && (
          <Button size="sm" variant="ghost" onClick={() => go(nav.nextUnsolved!, nav.linkSearch)}>
            Next unsolved
          </Button>
        )}
        <Link to={nav.back.to as never} params={nav.back.params as never} search={(nav.back.search ?? {}) as never} className="ml-auto text-sm text-graphite hover:text-ink">
          Back to {nav.label}
        </Link>
      </div>
    </div>
  )
}

// Opening a solution before solving: the item returns for review tomorrow.
export function revealSolution(key: string, solved: boolean) {
  if (solved) return
  revealItem(key, false)
  emitActivity({ type: 'reveal', itemKey: key })
}
