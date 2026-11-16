import { Link } from '@tanstack/react-router'
import { DifficultyText, StatusSquare } from '../components/ui'
import { primitives } from '../content/primitives'
import { questions } from '../content/questions'
import { manifest } from '../lib/content'
import { primitiveProgress, questionProgress } from '../lib/progress'

export default function FrontendHub() {
  const progress = questionProgress.useAll()
  const primProgress = primitiveProgress.useAll()
  const solved = questions.filter((q) => progress[q.id]?.status === 'solved').length
  const primSolved = primitives.filter((p) => primProgress[p.id]?.status === 'solved').length
  const tracks = manifest.tracks.filter((t) => t.id !== 'playbook' && t.section === 'frontend')

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <header className="pt-10 pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Frontend</h1>
        <p className="mt-1 max-w-2xl text-graphite">
          Machine-coding rounds in React and plain JavaScript with tests, the primitives they're built from, and cheat sheets for the theory questions.
        </p>
      </header>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="mc-h">
          <div className="flex items-baseline justify-between border-b border-rule-strong pb-2">
            <h2 id="mc-h" className="text-lg font-bold tracking-tight">
              <Link to="/frontend/questions" className="hover:text-accent">
                Machine coding
              </Link>
            </h2>
            <span className="text-sm tabular-nums text-graphite">
              {solved}/{questions.length}
            </span>
          </div>
          <ul>
            {questions.map((q) => {
              const s = progress[q.id]?.status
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
            <p className="mt-1 text-sm text-graphite">
              State, effects, delegation, debounce, focus management and more. Each comes as a snippet plus a fill-in exercise.
            </p>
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
