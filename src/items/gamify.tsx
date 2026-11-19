import { useEffect, useMemo, useRef, useState } from 'react'
import { cx, ProgressBar } from '../components/ui'
import { localDay, onXpAwarded, useStats, weekStartDay, type Stats } from '../lib/events'
import { isLearned, useQuizProgress } from '../lib/quiz'
import { addDays } from '../lib/xp'
import { useMastery } from './mastery'
import { allItems, collectionsById, getItem, type Section } from './registry'
import { useReviews } from './review'
import { isDone, useItemStatus, type StatusOf } from './status'

// ---------- Level and daily goal ----------

export function LevelMeter({ stats }: { stats: Stats | null }) {
  if (!stats) return <Placeholder label="Level" />
  const { level, current, next } = stats.level
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold">Level {level}</span>
        <span className="tabular-nums text-graphite">
          {stats.xp - current}/{next - current} XP
        </span>
      </div>
      <ProgressBar value={stats.xp - current} total={next - current} className="mt-1.5 h-1.5" />
      <p className="mt-1 text-xs text-faint">{stats.xp.toLocaleString('en-US')} XP all time</p>
    </div>
  )
}

export function GoalMeter({ stats }: { stats: Stats | null }) {
  if (!stats) return <Placeholder label="Daily goal" />
  const { items } = stats.today
  const { goal } = stats
  const { current, best, freezes, todayMet } = stats.streak
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold">Today</span>
        <span className="tabular-nums text-graphite">
          {Math.min(items, goal)}/{goal} items
        </span>
      </div>
      <div className="mt-1.5 flex gap-1" aria-hidden>
        {Array.from({ length: goal }, (_, i) => (
          <span key={i} className={cx('h-1.5 flex-1 rounded-full', i < items ? 'bg-accent' : 'bg-sunken')} />
        ))}
      </div>
      <p className="mt-2 text-sm">
        {current > 0 ? (
          <>
            <span className="font-semibold tabular-nums">{current}-day streak</span>
            {!todayMet && <span className="text-graphite"> · meet today's goal to keep it</span>}
          </>
        ) : (
          <span className="text-graphite">Meet the goal to start a streak.</span>
        )}
      </p>
      <p className="mt-0.5 text-xs text-faint">
        Best {best} · {freezes} {freezes === 1 ? 'freeze' : 'freezes'} held
        <span title="A freeze is earned every 7 goal days (max 2) and covers one missed day."> ⓘ</span>
      </p>
    </div>
  )
}

function Placeholder({ label }: { label: string }) {
  return (
    <div className="text-sm">
      <span className="font-semibold">{label}</span>
      <div className="mt-1.5 h-1.5 animate-pulse rounded-full bg-sunken" />
    </div>
  )
}

// ---------- Heatmap ----------

const WEEKS = 18

export function Heatmap({ stats }: { stats: Stats | null }) {
  const today = localDay()
  const start = addDays(weekStartDay(), -7 * (WEEKS - 1))
  const goal = stats?.goal ?? 3
  const frozen = new Set(stats?.streak.frozenDays ?? [])
  const cols = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)))
  const active = stats ? Object.values(stats.days).filter((d) => d.items > 0).length : 0
  return (
    <figure>
      <div className="flex gap-[3px]" role="img" aria-label={`Activity over the last ${WEEKS} weeks: ${active} active days`}>
        {cols.map((week, w) => (
          <div key={w} className="flex flex-1 flex-col gap-[3px]">
            {week.map((day) => {
              const n = stats?.days[day]?.items ?? 0
              const future = day > today
              return (
                <span
                  key={day}
                  title={future ? undefined : `${day}: ${n} ${n === 1 ? 'item' : 'items'}${frozen.has(day) ? ' (freeze used)' : ''}`}
                  className={cx(
                    'aspect-square w-full rounded-[2px]',
                    future ? 'bg-transparent' : n >= goal ? 'bg-accent' : n > 0 ? 'bg-accent/40' : frozen.has(day) ? 'border border-dashed border-accent' : 'bg-sunken',
                    day === today && 'ring-1 ring-ink/40',
                  )}
                />
              )
            })}
          </div>
        ))}
      </div>
      <figcaption className="mt-1.5 flex items-center gap-3 text-xs text-faint">
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-[2px] bg-accent/40" /> some
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-[2px] bg-accent" /> goal met
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-[2px] border border-dashed border-accent" /> freeze
        </span>
      </figcaption>
    </figure>
  )
}

// ---------- Readiness ----------

// A section is interview-ready when most of it is solved and the solved part
// has survived spaced review: solved counts 60%, mastered 40%, overdue costs.
export function readiness(section: Section, statusOf: StatusOf) {
  const items = allItems.filter((i) => i.section === section && i.gradable)
  if (!items.length) return { pct: 0, solved: 0, mastered: 0, due: 0, total: 0 }
  const s = items.map((i) => statusOf(i))
  const solved = s.filter((x) => isDone(x) || x === 'due').length
  const mastered = s.filter((x) => x === 'mastered').length
  const due = s.filter((x) => x === 'due').length
  const pct = Math.max(0, Math.round(((solved * 0.6 + mastered * 0.4 - due * 0.2) / items.length) * 100))
  return { pct, solved, mastered, due, total: items.length }
}

const SECTION_NAMES: [Section, string][] = [
  ['dsa', 'DSA'],
  ['frontend', 'Frontend'],
  ['java', 'Java'],
]

export function ReadinessMeters() {
  const statusOf = useItemStatus()
  return (
    <ul className="space-y-3">
      {SECTION_NAMES.map(([section, name]) => {
        const r = readiness(section, statusOf)
        return (
          <li key={section}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">{name}</span>
              <span className="tabular-nums text-graphite">{r.pct}%</span>
            </div>
            <ProgressBar value={r.pct} total={100} className="mt-1" />
            <p className="mt-0.5 text-xs text-faint">
              {r.solved}/{r.total} solved · {r.mastered} mastered{r.due ? ` · ${r.due} overdue` : ''}
            </p>
          </li>
        )
      })}
    </ul>
  )
}

// ---------- Weekly quests ----------

interface Quest {
  id: string
  title: string
  detail: string
  progress: number
  target: number
}

const QUEST_KEY = 'prepbench-quests'

// The weakest collection is picked once per week so the quest doesn't move
// while you work on it: the started collection with the lowest solve rate.
function weakSpot(week: string, statusOf: StatusOf): string | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(QUEST_KEY) ?? 'null') as { week: string; collection?: string } | null
    if (saved?.week === week && saved.collection && collectionsById.has(saved.collection)) return saved.collection
  } catch {
    // ignore
  }
  let best: { id: string; rate: number } | undefined
  for (const c of collectionsById.values()) {
    const keys = c.keys.filter((k) => getItem(k)?.gradable)
    if (keys.length < 3) continue
    const done = keys.filter((k) => isDone(statusOf(k))).length
    if (done === 0 || done === keys.length) continue
    const rate = done / keys.length
    if (!best || rate < best.rate) best = { id: c.id, rate }
  }
  // Only pin a real weak spot; before any progress has synced, keep looking.
  if (!best) return [...collectionsById.values()].find((c) => c.id.startsWith('pattern:'))?.id
  try {
    localStorage.setItem(QUEST_KEY, JSON.stringify({ week, collection: best.id }))
  } catch {
    // ignore
  }
  return best.id
}

export function useWeeklyQuests(stats: Stats | null): Quest[] {
  const statusOf = useItemStatus()
  const week = weekStartDay()
  const [weak, setWeak] = useState<string>()
  useEffect(() => setWeak(weakSpot(week, statusOf)), [week, statusOf])
  return useMemo(() => {
    const events = stats?.week ?? []
    const col = weak ? collectionsById.get(weak) : undefined
    const colKeys = new Set(col?.keys ?? [])
    const goalDays = stats ? Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter((d) => (stats.days[d]?.items ?? 0) >= stats.goal).length : 0
    const quests: Quest[] = [
      { id: 'reviews', title: 'Keep it fresh', detail: 'Do 7 spaced reviews', progress: events.filter((e) => e.type === 'review').length, target: 7 },
      { id: 'goal-days', title: 'Show up', detail: 'Meet your daily goal on 5 days', progress: goalDays, target: 5 },
      { id: 'mock', title: 'Under the clock', detail: 'Finish one mock interview', progress: events.filter((e) => e.type === 'mock').length, target: 1 },
    ]
    if (col) quests.splice(1, 0, { id: 'weak', title: `Shore up ${col.title}`, detail: `Solve 3 new items in your weakest spot`, progress: events.filter((e) => e.type === 'solve' && e.itemKey && colKeys.has(e.itemKey)).length, target: 3 })
    return quests.map((q) => ({ ...q, progress: Math.min(q.progress, q.target) }))
  }, [stats, weak, week])
}

export function QuestList({ quests }: { quests: Quest[] }) {
  return (
    <ul className="divide-y divide-rule">
      {quests.map((q) => {
        const done = q.progress >= q.target
        return (
          <li key={q.id} className="flex items-center gap-3 py-2.5">
            <span aria-hidden className={cx('grid size-5 shrink-0 place-items-center rounded-full text-[11px]', done ? 'bg-pass text-paper' : 'border border-rule-strong')}>
              {done ? '✓' : ''}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cx('truncate text-sm font-medium', done && 'text-graphite line-through')}>{q.title}</p>
              <p className="truncate text-xs text-graphite">{q.detail}</p>
            </div>
            <span className="shrink-0 text-sm tabular-nums text-graphite">
              {q.progress}/{q.target}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

// ---------- Badges ----------

export interface Badge {
  id: string
  title: string
  detail: string
  earned: boolean
}

export function useBadges(stats: Stats | null): Badge[] {
  const statusOf = useItemStatus()
  const mastery = useMastery()
  const reviews = useReviews()
  const quiz = useQuizProgress()
  return useMemo(() => {
    const gradable = allItems.filter((i) => i.gradable)
    const solved = gradable.filter((i) => isDone(statusOf(i)) || statusOf(i) === 'due')
    const hards = solved.filter((i) => i.difficulty === 'Hard').length
    const sections = new Set(solved.map((i) => i.section))
    const onTime = Object.values(reviews).reduce((s, r) => s + (r.onTime ?? 0), 0)
    const cards = Object.values(quiz).filter(isLearned).length
    const tiers = [...collectionsById.keys()].map((c) => mastery(c).tier)
    const best = stats?.streak.best ?? 0
    const mocks = stats?.mocks ?? []
    const b = (id: string, title: string, detail: string, earned: boolean): Badge => ({ id, title, detail, earned })
    return [
      b('first', 'First blood', 'Solve your first item', solved.length >= 1),
      b('ten', 'Warmed up', 'Solve 10 items', solved.length >= 10),
      b('fifty', 'Half a hundred', 'Solve 50 items', solved.length >= 50),
      b('century', 'Century', 'Solve 100 items', solved.length >= 100),
      b('hard', 'Hard hitter', 'Solve 5 Hard items', hards >= 5),
      b('streak3', 'Habit', 'Reach a 3-day streak', best >= 3),
      b('streak7', 'A full week', 'Reach a 7-day streak', best >= 7),
      b('streak30', 'Unbroken', 'Reach a 30-day streak', best >= 30),
      b('reviews', 'Spacing it out', 'Do 25 reviews on time', onTime >= 25),
      b('mock', 'Under pressure', 'Finish a mock interview', mocks.length >= 1),
      b('mock80', 'Offer energy', 'Score 80+ on a mock', mocks.some((m) => m.score >= 80)),
      b('bronze', 'On the board', 'Reach bronze in any collection', tiers.some((t) => t !== 'none')),
      b('gold', 'Gold standard', 'Reach gold in any collection', tiers.includes('gold')),
      b('polyglot', 'Full stack', 'Solve something in DSA, Frontend and Java', ['dsa', 'frontend', 'java'].every((s) => sections.has(s as Section))),
      b('cards', 'Card shark', 'Learn 200 flashcards', cards >= 200),
      b('level10', 'Double digits', 'Reach level 10', (stats?.level.level ?? 0) >= 10),
    ]
  }, [statusOf, mastery, reviews, quiz, stats])
}

export function BadgeGrid({ badges, compact = false }: { badges: Badge[]; compact?: boolean }) {
  const shown = compact ? [...badges.filter((b) => b.earned), ...badges.filter((b) => !b.earned)].slice(0, 8) : badges
  return (
    <ul className={cx('grid gap-2', compact ? 'grid-cols-4' : 'grid-cols-2 sm:grid-cols-4')}>
      {shown.map((b) => (
        <li key={b.id} title={`${b.title}: ${b.detail}${b.earned ? '' : ' (locked)'}`} className={cx('flex flex-col items-center gap-1 rounded-md border p-2 text-center', b.earned ? 'border-accent/40 bg-accent-soft' : 'border-rule opacity-55')}>
          <span aria-hidden className={cx('grid size-7 place-items-center rounded-full text-sm font-bold', b.earned ? 'bg-accent text-accent-ink' : 'bg-sunken text-faint')}>
            {b.earned ? '★' : '·'}
          </span>
          <span className={cx('text-[11px] leading-tight', compact && 'line-clamp-2')}>{b.title}</span>
          {!compact && <span className="text-[11px] leading-tight text-graphite">{b.detail}</span>}
          <span className="sr-only">{b.earned ? 'Earned' : 'Locked'}</span>
        </li>
      ))}
    </ul>
  )
}

// ---------- Mock scorecard ----------

export function MockTrend({ stats, kind }: { stats: Stats | null; kind: 'mock:dsa' | 'mock:phone-screen' }) {
  const mocks = (stats?.mocks ?? []).filter((m) => m.itemKey === kind).slice(0, 10).reverse()
  if (!mocks.length) return <p className="text-sm text-graphite">No mocks yet. Your scores and trend show up here.</p>
  const avg = Math.round(mocks.reduce((s, m) => s + m.score, 0) / mocks.length)
  return (
    <div>
      <div className="flex h-16 items-end gap-1" role="img" aria-label={`Last ${mocks.length} mock scores: ${mocks.map((m) => m.score).join(', ')}`}>
        {mocks.map((m, i) => (
          <span key={i} title={`${m.day}: ${m.score}`} className={cx('flex-1 rounded-t-[2px]', m.score >= 80 ? 'bg-pass' : m.score >= 50 ? 'bg-accent' : 'bg-fail/70')} style={{ height: `${Math.max(6, m.score)}%` }} />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-graphite">
        Last {mocks[mocks.length - 1].score} · average {avg} over {mocks.length}
      </p>
    </div>
  )
}

// ---------- XP toasts ----------

interface Toast {
  id: number
  text: string
  strong?: boolean
}

export function XpToasts() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const stats = useStats()
  const seq = useRef(0)
  const prev = useRef<{ goalMet: boolean; level: number } | null>(null)

  const push = (text: string, strong = false) => {
    const id = ++seq.current
    setToasts((t) => [...t.slice(-2), { id, text, strong }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), strong ? 4000 : 2500)
  }

  useEffect(
    () =>
      onXpAwarded((awarded) => {
        const xp = awarded.reduce((s, a) => s + a.xp, 0)
        if (xp > 0) push(`+${xp} XP`)
      }),
    [],
  )

  useEffect(() => {
    if (!stats) return
    const now = { goalMet: stats.today.goalMet, level: stats.level.level }
    const p = prev.current
    if (p) {
      if (!p.goalMet && now.goalMet) push(`Daily goal met · ${stats.streak.current}-day streak`, true)
      if (now.level > p.level) push(`Level ${now.level}`, true)
    }
    prev.current = now
  }, [stats])

  // The live region stays mounted even when empty: screen readers only announce
  // changes inside a region that already existed.
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col items-end gap-2" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cx('animate-[pb-toast_.25s_ease-out] rounded-md px-3 py-1.5 text-sm font-semibold shadow-lg', t.strong ? 'bg-mark text-mark-ink' : 'bg-ink text-paper')}>
          {t.text}
        </div>
      ))}
    </div>
  )
}
