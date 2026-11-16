import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { cx, ProgressBar } from '../components/ui'
import { manifest } from '../lib/content'
import { setExerciseDone, useExerciseProgress } from '../lib/exercises'
import { javaTracks } from './JavaHub'

function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(command).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1200)
        })
      }}
      className="max-w-full rounded border border-rule bg-sunken px-2 py-0.5 text-left font-mono text-xs break-all whitespace-normal text-graphite hover:border-rule-strong hover:text-ink"
      title="Copy command"
    >
      {copied ? 'Copied' : command}
    </button>
  )
}

export default function Exercises() {
  const progress = useExerciseProgress()
  const tracks = javaTracks().filter((t) => manifest.exercises.some((e) => e.module === t.id))
  const done = manifest.exercises.filter((e) => progress[e.id]?.done).length

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20">
      <header className="pt-10 pb-6">
        <Link to="/java" className="text-sm text-graphite hover:text-ink">
          Java
        </Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Exercises</h1>
        <p className="mt-2 max-w-2xl text-graphite">
          Each one is a starter class with failing tests in the <code className="font-mono text-[0.9em]">java/</code> folder of the repo. Make the tests pass in your IDE, then tick it here. Reference solutions sit in <code className="font-mono text-[0.9em]">java/solutions/</code> for when you're stuck.
        </p>
        <div className="mt-4 flex items-center gap-3 text-sm tabular-nums text-graphite">
          {done}/{manifest.exercises.length} done
          <ProgressBar value={done} total={manifest.exercises.length} className="w-40" />
        </div>
      </header>

      {manifest.exercises.length === 0 && <p className="text-graphite">No exercises yet.</p>}

      <div className="space-y-10">
        {tracks.map((t) => (
          <section key={t.id} id={t.id} aria-labelledby={`e-${t.id}`} className="scroll-mt-20">
            <h2 id={`e-${t.id}`} className="border-b border-rule-strong pb-2 text-lg font-bold tracking-tight">
              {t.title}
            </h2>
            <ul>
              {manifest.exercises
                .filter((e) => e.module === t.id)
                .map((e) => {
                  const isDone = !!progress[e.id]?.done
                  return (
                    <li key={e.id} className="border-b border-rule py-3">
                      <label className="flex cursor-pointer items-start gap-3">
                        <input type="checkbox" checked={isDone} onChange={(ev) => setExerciseDone(e.id, ev.target.checked)} className="mt-1 size-4 accent-accent" />
                        <span className="min-w-0 flex-1">
                          <span className={cx('block font-medium', isDone && 'text-graphite line-through decoration-rule-strong')}>{e.title}</span>
                          <span className="block text-sm text-graphite">{e.goal}</span>
                          <span className="mt-1 block text-sm">
                            <span className="text-faint">In the interview: </span>
                            {e.interview}
                          </span>
                          <span className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                            <code className="font-mono break-all text-graphite">{e.path}</code>
                            <CopyCommand command={e.test} />
                          </span>
                        </span>
                      </label>
                    </li>
                  )
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
