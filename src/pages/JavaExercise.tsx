import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Button } from '../components/ui'
import { ItemHeader } from '../fe/FeLayout'
import { ItemNavBar, SolvedPanel } from '../items/ItemNav'
import { NotesPane } from '../items/NotesPane'
import { manifest, tracksById } from '../lib/content'
import type { Exercise } from '../lib/contentTypes'
import { setExerciseDone, useExerciseProgress } from '../lib/exercises'

function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(command).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1200)))}
      className="w-full rounded-md border border-rule bg-sunken px-3 py-2 text-left font-mono text-[13px] break-all hover:border-rule-strong"
      title="Copy command"
    >
      {copied ? 'Copied' : `cd java && ${command}`}
    </button>
  )
}

export default function JavaExercise({ exercise: e }: { exercise: Exercise }) {
  const done = !!useExerciseProgress()[e.id]?.done
  const [justDone, setJustDone] = useState(false)
  useEffect(() => setJustDone(false), [e.id])
  const track = tracksById.get(e.module)
  const articles = manifest.articles.filter((a) => a.track === e.module)
  const solution = e.path.replace(/^src\/main\/java\//, 'solutions/')
  const testFile = e.path.replace(/^src\/main\//, 'src/test/').replace(/\.java$/, 'Test.java')

  return (
    <div>
      <ItemNavBar itemKey={`java:${e.id}`} />
      <div className="mx-auto max-w-3xl px-4 pt-6 pb-20">
        <ItemHeader title={e.title} difficulty="Medium" frequency="medium" extra={<span className="text-graphite">{track?.title}</span>} />
        <p className="text-[15.5px] leading-relaxed">{e.goal}</p>
        <p className="mt-3 rounded-md border-l-2 border-mark bg-sunken px-3 py-2 text-sm">
          <span className="font-medium">In the interview: </span>
          {e.interview}
        </p>

        <ol className="mt-8 space-y-4 text-sm">
          <li>
            <p className="font-medium">1. Open the starter</p>
            <code className="mt-1 block font-mono text-[13px] break-all text-graphite">java/{e.path}</code>
          </li>
          <li>
            <p className="font-medium">2. Run its tests until they pass</p>
            <div className="mt-1">
              <CopyCommand command={e.test} />
            </div>
            <p className="mt-1 text-xs text-graphite">
              Tests: <code className="font-mono">java/{testFile}</code>
            </p>
          </li>
          <li>
            <p className="font-medium">3. Mark it done</p>
            {done ? (
              <p className="mt-1 text-graphite">
                Done.{' '}
                <button type="button" className="underline underline-offset-4 hover:text-ink" onClick={() => setExerciseDone(e.id, false)}>
                  Undo
                </button>
              </p>
            ) : (
              <Button
                variant="primary"
                className="mt-2"
                onClick={() => {
                  setExerciseDone(e.id, true)
                  setJustDone(true)
                }}
              >
                Submit: my tests pass
              </Button>
            )}
          </li>
        </ol>

        {justDone && <SolvedPanel className="mt-6" itemKey={`java:${e.id}`} />}

        <section className="mt-10 border-t border-rule pt-6">
          <h2 className="font-semibold">Stuck?</h2>
          <p className="mt-1 text-sm text-graphite">
            The reference solution is in <code className="font-mono">java/{solution}</code>. Read the module first:
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {articles.map((a) => (
              <li key={a.slug}>
                <Link to="/read/$slug" params={{ slug: a.slug }} className="text-accent underline underline-offset-4">
                  {a.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-10 h-72">
          <NotesPane itemKey={`java:${e.id}`} prompt="Notes for the interview: the approach, the API choices, and what you'd say about trade-offs." />
        </section>
      </div>
    </div>
  )
}
