import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DifficultyText, ProgressBar, Spinner, StatusSquare, statusOf } from '../components/ui'
import { useDsaProgress } from '../dsa/progress'
import { loadPatternSheet, manifest, patternsById, problemsInPattern } from '../lib/content'

export default function PatternPage() {
  const { id = '' } = useParams()
  const pattern = patternsById.get(id)
  const [html, setHtml] = useState<string | null>(null)
  const progress = useDsaProgress()

  useEffect(() => {
    let live = true
    setHtml(null)
    loadPatternSheet(id).then((h) => live && setHtml(h ?? ''))
    return () => {
      live = false
    }
  }, [id])

  if (!pattern) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <p>That pattern doesn't exist.</p>
        <Link to="/problems" className="text-accent underline">
          See all problems
        </Link>
      </div>
    )
  }

  const problems = problemsInPattern(id)
  const solved = problems.filter((p) => progress[p.slug]?.status === 'solved').length
  const idx = manifest.patterns.findIndex((p) => p.id === id)
  const prev = manifest.patterns[idx - 1]
  const next = manifest.patterns[idx + 1]

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <header className="pt-10 pb-6">
        <Link to="/problems" className="text-sm text-graphite hover:text-ink">
          Problems
        </Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{pattern.title}</h1>
        <p className="mt-1 max-w-2xl text-graphite">{pattern.summary}</p>
      </header>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article className="prose min-w-0">{html === null ? <Spinner /> : <div dangerouslySetInnerHTML={{ __html: html }} />}</article>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Problems</h2>
            <span className="text-sm tabular-nums text-graphite">
              {solved}/{problems.length}
            </span>
          </div>
          <ProgressBar value={solved} total={problems.length} className="mt-2" />
          <ol className="mt-3">
            {problems.map((p) => (
              <li key={p.slug}>
                <Link to={`/problems/${p.slug}`} className="group flex items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-sunken">
                  <StatusSquare status={statusOf(progress[p.slug])} />
                  <span className="min-w-0 flex-1 truncate group-hover:text-accent">{p.title}</span>
                  <DifficultyText value={p.difficulty} className="text-xs" />
                </Link>
              </li>
            ))}
          </ol>
          <nav className="mt-6 flex justify-between gap-4 border-t border-rule pt-4 text-sm" aria-label="Patterns">
            {prev ? (
              <Link to={`/problems/patterns/${prev.id}`} className="text-graphite hover:text-accent">
                Previous: {prev.title}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link to={`/problems/patterns/${next.id}`} className="text-right text-graphite hover:text-accent">
                Next: {next.title}
              </Link>
            )}
          </nav>
        </aside>
      </div>
    </div>
  )
}
