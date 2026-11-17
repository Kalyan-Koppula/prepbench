import { Link } from '@tanstack/react-router'
import { Button, DifficultyText, ProgressBar, StatusSquare } from '../components/ui'
import { primitives } from '../content/primitives'
import { questions } from '../content/questions'
import { planProgress, usePlanResolver } from '../fe/PlanPage'
import { feKey, useFeProgress, type FeKind } from '../fe/progress'
import { manifest } from '../lib/content'
import { primitiveProgress, questionProgress } from '../lib/progress'
import { dueCards, isLearned, useQuizProgress } from '../lib/quiz'
import { sectionOfDeck } from './Quiz'

function PracticeRow({ to, title, summary, done, total, unit, action }: { to: string; title: string; summary: string; done: number; total: number; unit: string; action?: React.ReactNode }) {
  return (
    <li className="border-b border-rule last:border-0">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
        <div className="min-w-0 flex-1 basis-64">
          <Link to={to} className="text-lg font-bold tracking-tight hover:text-accent">
            {title}
          </Link>
          <p className="text-sm text-graphite">{summary}</p>
        </div>
        <div className="w-44 shrink-0 text-sm tabular-nums text-graphite">
          {done}/{total} {unit}
          <ProgressBar value={done} total={total} className="mt-1.5" />
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </li>
  )
}

export default function FrontendHub() {
  const fe = useFeProgress()
  const quiz = useQuizProgress()
  const ui = questionProgress.useAll()
  const primProgress = primitiveProgress.useAll()
  const resolve = usePlanResolver()
  const f = manifest.frontend

  const solved = (kind: FeKind, slugs: { slug: string }[]) => slugs.filter((x) => fe[feKey(kind, x.slug)]?.status === 'solved').length
  const decks = manifest.quizDecks.filter((d) => sectionOfDeck(d.id) === 'frontend')
  const deckIds = new Set(decks.map((d) => d.id))
  const cards = decks.reduce((s, d) => s + d.cardCount, 0)
  const learned = Object.values(quiz).filter((r) => deckIds.has(r.deck) && isLearned(r)).length
  const due = dueCards(quiz).filter(([, r]) => deckIds.has(r.deck)).length
  const plans = f.plans.filter((p) => p.kind !== 'worksheet')
  const worksheets = f.plans.filter((p) => p.kind === 'worksheet')
  const uiSolved = questions.filter((q) => ui[q.id]?.status === 'solved').length
  const primSolved = primitives.filter((p) => primProgress[p.id]?.status === 'solved').length
  const tracks = manifest.tracks.filter((t) => t.section === 'frontend' && t.id !== 'playbook')

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <header className="pt-10 pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Frontend</h1>
        <p className="mt-1 max-w-2xl text-graphite">
          The JS round first: utilities and polyfills, output puzzles, quick-fire theory, hooks and types. Then the UI build and system design rounds.
        </p>
      </header>

      {plans.length > 0 && (
        <section aria-labelledby="plans-h" className="mb-12">
          <h2 id="plans-h" className="mb-3 font-semibold">
            Study plans
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {plans.map((p) => {
              const { done, total } = planProgress(p, resolve)
              return (
                <li key={p.id}>
                  <Link to="/frontend/plans/$id" params={{ id: p.id }} className="block h-full rounded-lg border border-rule bg-raised p-4 hover:border-accent">
                    <span className="block font-bold tracking-tight">{p.title}</span>
                    <span className="mt-0.5 block text-sm text-graphite">{p.summary}</span>
                    <span className="mt-3 flex items-center gap-3 text-sm tabular-nums text-graphite">
                      {done}/{total}
                      <ProgressBar value={done} total={total} className="flex-1" />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="round1-h" className="mb-12">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule-strong pb-2">
          <h2 id="round1-h" className="text-xl font-bold tracking-tight">
            First round
          </h2>
          <Link to="/frontend/mock">
            <Button variant="primary" size="sm">
              45-minute phone screen
            </Button>
          </Link>
        </div>
        <ul>
          <PracticeRow to="/frontend/js" title="JS coding" summary="Implement debounce, Promise.all, deep clone, an event emitter, DOM traversal. Graded by tests in your browser." done={solved('js', f.jsQuestions)} total={f.jsQuestions.length} unit="solved" />
          <PracticeRow to="/frontend/output" title="What gets logged?" summary="Predict the console output: event loop, closures, this, coercion, prototypes." done={solved('output', f.outputQuestions)} total={f.outputQuestions.length} unit="correct" />
          <PracticeRow
            to="/quiz"
            title="Flashcards"
            summary="Quick-fire theory across JS, the browser, HTML, CSS, React, TypeScript and performance, with spaced review."
            done={learned}
            total={cards}
            unit="learned"
            action={
              <Link to="/quiz" search={{ section: 'frontend' }}>
                <Button size="sm" variant={due ? 'mark' : 'secondary'}>
                  {due ? `Review ${due} due` : 'Study cards'}
                </Button>
              </Link>
            }
          />
          <PracticeRow to="/frontend/hooks" title="React hooks" summary="Write custom hooks against Testing Library tests: timers, effects, cleanup, race conditions." done={solved('hook', f.hooks)} total={f.hooks.length} unit="solved" />
          <PracticeRow to="/frontend/types" title="TypeScript types" summary="Type-level challenges checked by the TypeScript compiler, from MyPick to path types." done={solved('type', f.typeChallenges)} total={f.typeChallenges.length} unit="solved" />
        </ul>
        {decks.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {decks.map((d) => (
              <li key={d.id}>
                <Link to="/quiz/$deck" params={{ deck: d.id }} className="text-graphite hover:text-accent">
                  {d.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {worksheets.length > 0 && (
        <section aria-labelledby="ws-h" className="mb-12">
          <h2 id="ws-h" className="mb-1 font-semibold">
            Topic worksheets
          </h2>
          <p className="mb-3 text-sm text-graphite">One topic end to end: read, code, predict, drill.</p>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {worksheets.map((w) => {
              const { done, total } = planProgress(w, resolve)
              return (
                <li key={w.id} className="border-b border-rule">
                  <Link to="/frontend/plans/$id" params={{ id: w.id }} className="flex items-center gap-3 py-2.5 hover:text-accent">
                    <span className="min-w-0 flex-1 truncate font-medium">{w.title}</span>
                    <span className="shrink-0 text-sm tabular-nums text-graphite">
                      {done}/{total}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="mc-h">
          <div className="flex items-baseline justify-between border-b border-rule-strong pb-2">
            <h2 id="mc-h" className="text-xl font-bold tracking-tight">
              <Link to="/frontend/questions" className="hover:text-accent">
                UI coding round
              </Link>
            </h2>
            <span className="text-sm tabular-nums text-graphite">
              {uiSolved}/{questions.length}
            </span>
          </div>
          <ul>
            {questions.map((q) => {
              const s = ui[q.id]?.status
              return (
                <li key={q.id} className="border-b border-rule">
                  <Link to="/frontend/questions/$id" params={{ id: q.id }} className="group flex items-center gap-3 px-1 py-2.5 hover:bg-sunken">
                    <StatusSquare status={s === 'solved' ? 'solved' : s === 'in-progress' ? 'attempted' : 'todo'} />
                    <span className="min-w-0 flex-1 truncate font-medium group-hover:text-accent">{q.title}</span>
                    <span className="hidden text-sm text-graphite sm:inline">{q.category}</span>
                    <DifficultyText value={q.difficulty} className="w-16 text-right text-sm" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>

        <aside className="space-y-10">
          <section>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold tracking-tight">
                <Link to="/frontend/primitives" className="hover:text-accent">
                  Primitives
                </Link>
              </h2>
              <span className="text-sm tabular-nums text-graphite">
                {primSolved}/{primitives.length}
              </span>
            </div>
            <p className="mt-1 text-sm text-graphite">State, effects, delegation, debounce, focus management and more, as snippets plus fill-in exercises.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold tracking-tight">Cheat sheets</h2>
            <ul className="mt-2 border-t border-rule text-sm">
              {tracks.map((t) => (
                <li key={t.id} className="border-b border-rule">
                  <Link to="/read" hash={`t-${t.id}`} className="flex justify-between gap-3 py-2 hover:text-accent">
                    <span className="font-medium">{t.title}</span>
                    <span className="text-faint">{manifest.articles.filter((a) => a.track === t.id).length}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
