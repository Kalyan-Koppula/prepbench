import { QuestMap } from '../items/QuestMap'
import { Link } from '@tanstack/react-router'
import { Button, cx, ProgressBar } from '../components/ui'
import { ContinueCard, PlanCards } from '../items/hub'
import { MasteryBadge, useMastery } from '../items/mastery'
import { manifest } from '../lib/content'
import type { TrackMeta } from '../lib/contentTypes'
import { useExerciseProgress } from '../lib/exercises'
import { dueCards, isLearned, useQuizProgress } from '../lib/quiz'

const WEEK_THEMES: Record<number, string> = {
  1: 'The language and how Java does objects',
  2: 'Collections, memory, and writing thread-safe code',
  3: 'Tooling, Spring core, and REST with Spring Boot',
  4: 'Persistence, security, the capstone, and drilling',
}

export const javaTracks = () => manifest.tracks.filter((t) => t.section === 'java').sort((a, b) => a.order - b.order)

function ModuleCard({ track }: { track: TrackMeta }) {
  const quiz = useQuizProgress()
  const exercises = useExerciseProgress()
  const mastery = useMastery()
  const articles = manifest.articles.filter((a) => a.track === track.id)
  const deck = manifest.quizDecks.find((d) => d.module === track.id)
  const exs = manifest.exercises.filter((e) => e.module === track.id)
  const done = exs.filter((e) => exercises[e.id]?.done).length
  const deckRecords = deck ? Object.values(quiz).filter((r) => r.deck === deck.id) : []
  const learned = deckRecords.filter(isLearned).length
  const due = deck ? dueCards(quiz).filter(([, r]) => r.deck === deck.id).length : 0

  return (
    <section className="min-w-0 rounded-lg border border-rule bg-raised p-4" aria-labelledby={`m-${track.id}`}>
      <h3 id={`m-${track.id}`} className="flex items-center gap-2 font-bold tracking-tight">
        {track.title}
        <MasteryBadge tier={mastery(`java:${track.id}`).tier} withLabel />
      </h3>
      <p className="mt-0.5 text-sm text-graphite">{track.summary}</p>

      <ul className="mt-3 space-y-0.5 text-sm">
        {articles.map((a) => (
          <li key={a.slug}>
            <Link to="/read/$slug" params={{ slug: a.slug }} search={{ from: `col:track:${track.id}` }} className="flex items-baseline gap-2 py-0.5 text-ink hover:text-accent">
              <span className="min-w-0 flex-1 truncate">{a.title}</span>
              <span className="shrink-0 text-xs text-faint">{a.readMinutes} min</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-3 border-t border-rule pt-3 text-sm sm:grid-cols-2">
        {deck && (
          <div>
            <div className="flex items-baseline justify-between">
              <Link to="/quiz/$deck" params={{ deck: deck.id }} className="font-medium hover:text-accent">
                Quiz deck
              </Link>
              <span className="tabular-nums text-graphite">
                {learned}/{deck.cardCount}
              </span>
            </div>
            <ProgressBar value={learned} total={deck.cardCount} className="mt-1.5" />
            {due > 0 ? (
              <p className="mt-1 text-xs">
                <span className="bg-mark px-1 text-mark-ink">{due} due</span>
              </p>
            ) : (
              <p className="mt-1 text-xs text-faint">{deckRecords.length === 0 ? `${deck.cardCount} cards` : 'Nothing due'}</p>
            )}
          </div>
        )}
        {exs.length > 0 && (
          <div>
            <div className="flex items-baseline justify-between">
              <Link to="/java/exercises" search={{ cat: track.id }} className="font-medium hover:text-accent">
                Exercises
              </Link>
              <span className="tabular-nums text-graphite">
                {done}/{exs.length}
              </span>
            </div>
            <ProgressBar value={done} total={exs.length} className="mt-1.5" />
            <p className="mt-1 text-xs text-faint">{exs.length === done ? 'All done' : 'In the companion repo'}</p>
          </div>
        )}
      </div>
    </section>
  )
}

export default function JavaHub() {
  const quiz = useQuizProgress()
  const exercises = useExerciseProgress()
  const tracks = javaTracks()
  const weeks = [...new Set(tracks.map((t) => t.week ?? 0))].sort((a, b) => a - b)
  const totalCards = manifest.quizDecks.reduce((s, d) => s + d.cardCount, 0)
  const learned = Object.values(quiz).filter(isLearned).length
  const due = dueCards(quiz).length
  const exDone = manifest.exercises.filter((e) => exercises[e.id]?.done).length

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <header className="pt-10 pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Java, in four weeks</h1>
        <p className="mt-2 max-w-2xl text-graphite">
          Enough Java, Spring and the ecosystem to pass a backend interview, for someone who already knows how to program and ship. Read the module, drill its deck until the cards are green, and make the exercises' tests pass in the companion repo.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link to="/quiz" search={{ section: 'java' }}>
            <Button variant={due > 0 ? 'mark' : 'primary'}>{due > 0 ? `Review ${due} due ${due === 1 ? 'card' : 'cards'}` : 'Start a review'}</Button>
          </Link>
          <Link to="/java/exercises" className="inline-flex h-9 items-center px-2 text-sm text-graphite hover:text-ink">
            Exercises {exDone}/{manifest.exercises.length}
          </Link>
          <span className="inline-flex h-9 items-center px-2 text-sm text-graphite">
            Repo: <code className="ml-1 font-mono text-[0.9em]">java/</code>
          </span>
          <span className="text-sm tabular-nums text-faint">
            {learned}/{totalCards} cards learned
          </span>
        </div>
      </header>

      <QuestMap quest="java" />
      <ContinueCard section="java" />
      <PlanCards section="java" />

      {tracks.length === 0 && <p className="text-graphite">No Java content yet.</p>}

      <div className="space-y-12">
        {weeks.map((week) => (
          <section key={week} aria-labelledby={`w-${week}`}>
            <div className="mb-4 flex items-baseline gap-3 border-b border-rule-strong pb-2">
              <h2 id={`w-${week}`} className={cx('shrink-0 text-lg font-bold tracking-tight whitespace-nowrap', week === 0 && 'sr-only')}>
                Week {week}
              </h2>
              <p className="text-sm text-graphite">{WEEK_THEMES[week]}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {tracks
                .filter((t) => (t.week ?? 0) === week)
                .map((t) => (
                  <ModuleCard key={t.id} track={t} />
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
