import { Link } from '@tanstack/react-router'
import { DifficultyText, StatusSquare } from '../components/ui'
import { ItemLink } from '../items/ItemNav'
import { dueKeys } from '../items/nav'
import { getItem, KIND_LABEL, type Item, type Section } from '../items/registry'
import { useReviews, type Rating } from '../items/review'
import { formatShortDate } from '../lib/dates'
import { dueCards, useQuizProgress } from '../lib/quiz'
import { sectionOfDeck } from './Quiz'

const DAY = 86_400_000
const SECTIONS: [Section | 'ai', string][] = [
  ['dsa', 'DSA'],
  ['frontend', 'Frontend'],
  ['java', 'Java'],
  ['ai', 'AI'],
]
const RATING_LABEL: Record<Rating, string> = { clean: 'clean', struggled: 'struggled', help: 'needed help' }

function overdue(dueAt: number, now: number) {
  const d = Math.floor((now - dueAt) / DAY)
  return d <= 0 ? 'due today' : `${d} ${d === 1 ? 'day' : 'days'} overdue`
}

export default function Review() {
  const reviews = useReviews()
  const quiz = useQuizProgress()
  const now = Date.now()
  const due = dueKeys(reviews, now)
    .map(getItem)
    .filter((i): i is Item => !!i)
  const cards = dueCards(quiz)
  const cardsBySection = new Map<string, number>()
  for (const [, r] of cards) {
    const s = sectionOfDeck(r.deck)
    cardsBySection.set(s, (cardsBySection.get(s) ?? 0) + 1)
  }

  // The next seven days, so a light day can be used to get ahead.
  const upcoming = Array.from({ length: 7 }, (_, i) => {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    const from = start.getTime() + (i + 1) * DAY
    const n = Object.entries(reviews).filter(([k, r]) => getItem(k)?.gradable && r.dueAt >= from && r.dueAt < from + DAY).length
    return { at: from, n }
  })
  const maxUp = Math.max(1, ...upcoming.map((u) => u.n))

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20">
      <header className="pt-10 pb-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Review</h1>
        <p className="mt-1 max-w-2xl text-graphite">
          Everything you solved comes back on a 1, 3, 7, 16, 35 and 90 day ladder. Solve it again from a blank editor, rate how it went, and Next takes you to the following one.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {due.length > 0 ? (
            <ItemLink item={due[0]} search={{ from: 'review' }} className="inline-flex h-9 items-center rounded-md bg-mark px-4 text-sm font-semibold text-mark-ink hover:brightness-95">
              Start the queue · {due.length} due
            </ItemLink>
          ) : (
            <span className="text-sm text-graphite">Nothing due. Nice.</span>
          )}
          <Link to="/quiz" className="inline-flex h-9 items-center rounded-md border border-rule bg-raised px-4 text-sm font-medium hover:border-rule-strong">
            {cards.length ? `Flashcards · ${cards.length} due` : 'Flashcards'}
          </Link>
        </div>
      </header>

      {SECTIONS.map(([section, label]) => {
        const rows = due.filter((i) => i.section === section)
        const nCards = cardsBySection.get(section) ?? 0
        if (!rows.length && !nCards) return null
        return (
          <section key={section} aria-labelledby={`rv-${section}`} className="mb-10">
            <div className="flex items-baseline justify-between border-b border-rule-strong pb-2">
              <h2 id={`rv-${section}`} className="text-lg font-bold tracking-tight">
                {label}
              </h2>
              {nCards > 0 && (
                <Link to="/quiz" search={{ section: section as 'frontend' | 'java' | 'ai' }} className="text-sm text-accent underline underline-offset-4">
                  {nCards} cards due
                </Link>
              )}
            </div>
            <ul>
              {rows.map((item) => {
                const r = reviews[item.key]
                return (
                  <li key={item.key} className="border-b border-rule last:border-0">
                    <ItemLink item={item} search={{ from: 'review' }} className="group flex items-center gap-3 px-1 py-2.5 hover:bg-sunken">
                      <StatusSquare status="due" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium group-hover:text-accent">{item.title}</span>
                        <span className="block truncate text-xs text-graphite">
                          {KIND_LABEL[item.kind]} · {overdue(r.dueAt, now)}
                          {r.lastRating && ` · last time ${RATING_LABEL[r.lastRating]}`}
                        </span>
                      </span>
                      {item.difficulty && <DifficultyText value={item.difficulty} className="w-16 text-right text-sm" />}
                    </ItemLink>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      <section aria-labelledby="up-h">
        <h2 id="up-h" className="mb-3 font-semibold">
          Coming up
        </h2>
        <ul className="grid grid-cols-7 gap-2 text-center text-xs">
          {upcoming.map((u) => (
            <li key={u.at}>
              <div className="flex h-16 items-end justify-center rounded-md bg-sunken p-1">
                <span className="w-full rounded-[2px] bg-accent/60" style={{ height: `${(u.n / maxUp) * 100}%` }} />
              </div>
              <p className="mt-1 tabular-nums">{u.n}</p>
              <p className="text-faint">{formatShortDate(u.at)}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
