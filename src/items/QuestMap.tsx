import { Link } from '@tanstack/react-router'
import { useMemo } from 'react'
import { cx, ProgressBar } from '../components/ui'
import { useStats } from '../lib/events'
import { ItemLink } from './ItemNav'
import { quests, questState, type QuestId, type QuestState, type StageState } from './quests'
import { useItemStatus } from './status'

// ---------- Characters (original pixel art, 12×16) ----------

const PALETTE: Record<string, string> = {
  H: 'var(--accent)', // mage hat and robe
  R: 'var(--accent)',
  B: '#1d2a6b',
  D: 'var(--accent)', // knight shield
  S: '#f2c79a', // skin
  E: '#1b1b1b',
  K: '#5a3b22', // boots
  T: '#8a5a2b', // staff
  O: '#ffd84a', // orb
  Y: '#e0b13a', // gold trim
  M: '#c9d1dc', // helmet
  V: '#2b3340',
  A: '#9aa4b5', // armour
  X: '#e8eef5', // blade
  P: '#c0392b', // plume
  L: '#8a5a2b', // leather
  G: '#2f7d5b', // hood
  C: '#3a9b6f', // cloak
  W: '#6b4423', // bow
}

const SPRITES: Record<QuestId, string[]> = {
  dsa: [
    '......HH...O',
    '.....HHHH..T',
    '....HHHHHH.T',
    '...HHHHHHH.T',
    '..BBBBBBBBBT',
    '....SSSS...T',
    '....ESSE...T',
    '....SSSS...T',
    '...RRRRRR.ST',
    '..RRRRRRRRRT',
    '..RRRYRRRR.T',
    '..RRRYRRRR.T',
    '..RRRYRRRR.T',
    '..RRRRRRRR.T',
    '...KK..KK..T',
    '...KK..KK...',
  ],
  frontend: [
    '....GGGG....',
    '...GGGGGG.W.',
    '..GGSSSSGG.W',
    '..GGESSEGG.W',
    '..GGSSSSGG.W',
    '...GCCCCG..W',
    '..CCCCCCCC.W',
    '..CLLLLLLCSW',
    '..CLLYYLLC.W',
    '..CLLLLLLC.W',
    '..CLLLLLLC.W',
    '...LLLLLL.W.',
    '...LL..LL...',
    '...LL..LL...',
    '...KK..KK...',
    '............',
  ],
  java: [
    '....PP......',
    '....MMMM....',
    '...MMMMMM...',
    '...MVVVVM...',
    '...MMMMMM..X',
    '....MMMM...X',
    '..AAAAAAAA.X',
    '.DDDAAAAAA.X',
    '.DYDAAAAAA.X',
    '.DDDAYYAAAYX',
    '.DDDAAAAAA.L',
    '..DAAAAAAA..',
    '...AA..AA...',
    '...AA..AA...',
    '...KK..KK...',
    '............',
  ],
}

export function Sprite({ quest, className, bob = false }: { quest: QuestId; className?: string; bob?: boolean }) {
  const rects = useMemo(
    () =>
      SPRITES[quest].flatMap((row, y) =>
        [...row].map((ch, x) => (ch === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={PALETTE[ch]} />)),
      ),
    [quest],
  )
  return (
    <svg viewBox="0 0 12 16" shapeRendering="crispEdges" aria-hidden className={cx(bob && 'pb-bob', className)}>
      {rects}
    </svg>
  )
}

// ---------- Map ----------

interface Layout {
  perRow: number
  width: number
  rowH: number
  padX: number
  padTop: number
  padBottom: number
}

const DESKTOP: Layout = { perRow: 6, width: 1100, rowH: 132, padX: 70, padTop: 64, padBottom: 84 }
const MOBILE: Layout = { perRow: 3, width: 360, rowH: 128, padX: 52, padTop: 64, padBottom: 80 }

function points(n: number, l: Layout) {
  const rows = Math.ceil(n / l.perRow)
  const step = (l.width - 2 * l.padX) / Math.max(1, l.perRow - 1)
  const pts = Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / l.perRow)
    const c = i % l.perRow
    const col = r % 2 ? l.perRow - 1 - c : c
    // A gentle wave along each row so the road winds.
    return { x: l.padX + col * step, y: l.padTop + r * l.rowH + (c % 2 ? 10 : -10), row: r }
  })
  return { pts, height: l.padTop + (rows - 1) * l.rowH + l.padBottom }
}

function segment(a: { x: number; y: number; row: number }, b: { x: number; y: number; row: number }, l: Layout) {
  if (a.row === b.row) {
    const mx = (a.x + b.x) / 2
    return `C ${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`
  }
  // Row change: swing out past the edge and come back.
  const out = a.row % 2 ? -1 : 1
  const bulge = Math.min(l.rowH * 0.5, l.padX - 6) * out
  return `C ${a.x + bulge} ${a.y} ${b.x + bulge} ${b.y} ${b.x} ${b.y}`
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

function Node({ s, index, state, x, y, width, height }: { s: StageState; index: number; state: QuestState; x: number; y: number; width: number; height: number }) {
  const isBoss = !!s.def.boss
  const current = index === Math.min(state.current, state.stages.length - 1)
  const distance = index - state.current
  const fog = distance > 2 && !s.cleared
  const actStart = index === 0 || state.def.stages[index - 1].act !== s.def.act
  const label = `Stage ${index + 1}${isBoss ? ' (boss)' : ''}: ${s.def.title}. ${s.def.boss?.kind === 'mock' ? (s.done ? `Best score ${s.done}` : 'Not attempted') : `${s.done} of ${s.total} done`}. ${s.stars} of 3 stars${s.cleared ? ', cleared' : ''}${current ? ', you are here' : ''}.`
  const size = isBoss ? 52 : 40
  return (
    <li className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%`, marginTop: -size / 2 }}>
      <Link
        to={s.def.link.to as never}
        params={s.def.link.params as never}
        search={(s.def.link.search ?? {}) as never}
        hash={s.def.link.hash}
        aria-label={label}
        title={label}
        className={cx(
          'relative grid place-items-center rounded-full border-2 font-bold tabular-nums transition-transform hover:scale-110 focus-visible:scale-110',
          isBoss ? 'text-xl' : 'text-sm',
          s.cleared ? 'border-accent bg-accent text-accent-ink' : current ? 'border-accent bg-raised text-ink ring-4 ring-mark' : 'border-rule-strong bg-raised text-graphite',
          isBoss && !s.cleared && 'border-fail/60',
          fog && 'opacity-45',
        )}
        style={{ width: size, height: size }}
      >
        {isBoss ? '⚔' : s.cleared ? '✓' : index + 1}
        {actStart && (
          <span className="absolute -top-2 -left-2 rounded-sm bg-ink px-1 text-[9px] leading-4 font-bold text-paper" aria-hidden>
            {ROMAN[s.def.act] ?? s.def.act + 1}
          </span>
        )}
      </Link>
      <span aria-hidden className={cx('mt-0.5 text-[11px] leading-none tracking-wider', fog && 'opacity-45')}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={i < s.stars ? 'text-[#e0b13a]' : 'text-rule-strong'}>
            ★
          </span>
        ))}
      </span>
      <span aria-hidden className={cx('mt-0.5 line-clamp-2 w-[104px] text-center text-[11px] leading-tight', current ? 'font-semibold text-ink' : 'text-graphite', fog && 'opacity-45')}>
        {s.def.title}
      </span>
    </li>
  )
}

function MapView({ state, layout, className }: { state: QuestState; layout: Layout; className?: string }) {
  const n = state.stages.length
  const { pts, height } = points(n, layout)
  const here = Math.min(state.current, n - 1)
  const segs = pts.slice(1).map((p, i) => segment(pts[i], p, layout))
  const walked = `M ${pts[0].x} ${pts[0].y} ${segs.slice(0, here).join(' ')}`
  const ahead = `M ${pts[here].x} ${pts[here].y} ${segs.slice(here).join(' ')}`
  const hero = pts[here]
  return (
    <div className={cx('relative w-full', className)} style={{ aspectRatio: `${layout.width} / ${height}` }}>
      <svg viewBox={`0 0 ${layout.width} ${height}`} className="absolute inset-0 size-full" aria-hidden>
        <path d={ahead} fill="none" stroke="var(--rule-strong)" strokeWidth={5} strokeDasharray="2 10" strokeLinecap="round" />
        {here > 0 && <path d={walked} fill="none" stroke="var(--accent)" strokeWidth={6} strokeLinecap="round" opacity={0.85} />}
      </svg>
      <ol aria-label={`${state.def.realm}: ${n} stages`}>
        {state.stages.map((s, i) => (
          <Node key={s.def.id} s={s} index={i} state={state} x={pts[i].x} y={pts[i].y} width={layout.width} height={height} />
        ))}
      </ol>
      {/* The character stands on the current stage. */}
      <div className="pointer-events-none absolute -translate-x-1/2" style={{ left: `${(hero.x / layout.width) * 100}%`, top: `${(hero.y / height) * 100}%`, marginTop: -(state.stages[here].def.boss ? 26 : 20) - 44 }}>
        <Sprite quest={state.def.id} bob className="h-11 w-[33px] drop-shadow-[0_2px_0_rgba(0,0,0,0.15)]" />
      </div>
    </div>
  )
}

// ---------- Character card + map ----------

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  const pct = Math.round(value * 100)
  return (
    <div title={hint}>
      <div className="flex justify-between gap-2 text-[11px] font-semibold tracking-wide text-graphite uppercase">
        <span>{label}</span>
        <span className="tabular-nums">{pct}</span>
      </div>
      <ProgressBar value={pct} total={100} className="mt-1 h-1.5" />
    </div>
  )
}

export function useQuest(quest: QuestId) {
  const statusOf = useItemStatus()
  const stats = useStats()
  return useMemo(() => questState(quests()[quest], statusOf, stats), [quest, statusOf, stats])
}

export function QuestMap({ quest }: { quest: QuestId }) {
  const state = useQuest(quest)
  const n = state.stages.length
  const here = state.stages[Math.min(state.current, n - 1)]
  const beaten = state.current >= n
  const act = state.def.acts[here.def.act]

  return (
    <section id="quest" aria-labelledby={`quest-${quest}`} className="mb-12 scroll-mt-16 overflow-hidden rounded-xl border border-rule bg-raised">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 border-b border-rule p-4 sm:p-5">
        <div className="grid size-20 shrink-0 place-items-center rounded-lg bg-sunken">
          <Sprite quest={quest} className="h-16 w-12" />
        </div>
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-xs font-semibold tracking-wider text-graphite uppercase">{state.def.realm}</p>
          <h2 id={`quest-${quest}`} className="text-xl font-extrabold tracking-tight">
            {state.def.name} <span className="font-semibold text-graphite">· {state.rank}</span>
          </h2>
          <p className="mt-0.5 text-sm text-graphite">
            Lv {state.level} · {state.cleared}/{n} stages cleared ·{' '}
            {beaten ? (
              'the realm is yours'
            ) : (
              <>
                Act {ROMAN[here.def.act]}: {act}
              </>
            )}
          </p>
        </div>
        <div className="grid w-full grid-cols-3 gap-4 sm:w-80">
          <Stat label="Progress" value={state.progress} hint="Share of this realm's items finished" />
          <Stat label="Mastery" value={state.mastery} hint="Finished items that survived three spaced reviews" />
          <Stat label="Fresh" value={state.freshness} hint="Finished items that aren't overdue for review" />
        </div>
      </div>

      <div className="graph-paper px-2 py-2 sm:px-4">
        <MapView state={state} layout={DESKTOP} className="hidden md:block" />
        <MapView state={state} layout={MOBILE} className="md:hidden" />
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-rule p-4 sm:px-5">
        <p className="min-w-0 flex-1 basis-60 text-sm">
          {beaten ? (
            <>Every stage cleared and the boss beaten. Keep the stars by keeping reviews fresh.</>
          ) : here.def.boss?.kind === 'mock' ? (
            <>
              <span className="font-semibold">Boss: {here.def.title}.</span> Score 80 or more to clear it{here.done ? ` (best so far ${here.done})` : ''}.
            </>
          ) : (
            <>
              <span className="font-semibold">
                Stage {state.current + 1}: {here.def.title}
              </span>{' '}
              <span className="text-graphite">
                · {here.done}/{here.total} done, {Math.max(0, Math.ceil(here.total * 0.6) - here.done)} more to clear
              </span>
            </>
          )}
        </p>
        {!beaten &&
          (here.def.boss?.kind === 'mock' ? (
            <Link to={here.def.boss.to} className="inline-flex h-9 items-center rounded-md bg-ink px-4 text-sm font-semibold text-paper hover:bg-accent">
              Face the boss
            </Link>
          ) : here.next ? (
            <ItemLink item={here.next} search={{ from: `col:${here.next.collection}` }} className="inline-flex h-9 max-w-full items-center truncate rounded-md bg-ink px-4 text-sm font-semibold text-paper hover:bg-accent">
              Continue quest: {here.next.title}
            </ItemLink>
          ) : null)}
      </div>
    </section>
  )
}

// ---------- Today: the party ----------

const HUB: Record<QuestId, string> = { dsa: '/dsa', frontend: '/frontend', java: '/java' }

function Member({ quest }: { quest: QuestId }) {
  const state = useQuest(quest)
  const n = state.stages.length
  const here = state.stages[Math.min(state.current, n - 1)]
  return (
    <Link to={HUB[quest]} hash="quest" className="group flex min-w-0 items-center gap-3 rounded-lg border border-rule bg-raised p-3 hover:border-accent">
      <span className="grid size-12 shrink-0 place-items-center rounded-md bg-sunken">
        <Sprite quest={quest} className="h-10 w-[30px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold group-hover:text-accent">
          {state.def.name} <span className="font-medium text-graphite">· Lv {state.level}</span>
        </span>
        <span className="block truncate text-xs text-graphite">
          {state.rank} · {state.current >= n ? 'realm cleared' : `Stage ${state.current + 1}/${n}: ${here.def.title}`}
        </span>
        <ProgressBar value={state.cleared} total={n} className="mt-1.5" />
      </span>
    </Link>
  )
}

export function Party() {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Member quest="dsa" />
      <Member quest="frontend" />
      <Member quest="java" />
    </div>
  )
}
