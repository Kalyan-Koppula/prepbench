import { ClientOnly } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import CodeBlock from '../components/CodeBlock'
import ExerciseWorkspace, { type Exercise } from '../components/ExerciseWorkspace'
import { primitives, type Primitive, type PrimitiveNote } from '../content/primitives'
import { primitiveProgress, type ProgressStatus, type ProgressStore } from '../lib/progress'

const statusLabel: Record<ProgressStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  solved: 'Solved',
}

const statusColor: Record<ProgressStatus, string> = {
  'not-started': 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400',
  'in-progress': 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  solved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
}

// Renders `code` and *emphasis* spans inside note text.
function InlineText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\*[^*]+\*)/).map((part, i) => {
        if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
          return (
            <code key={i} className="rounded bg-neutral-100 px-1 font-mono text-[0.9em] dark:bg-neutral-800">
              {part.slice(1, -1)}
            </code>
          )
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 1) return <em key={i}>{part.slice(1, -1)}</em>
        return part
      })}
    </>
  )
}

function NoteSection({ note }: { note: PrimitiveNote }) {
  return (
    <div className="mt-5">
      <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{note.title}</h3>
      <div className="mt-2 flex flex-col gap-2 text-sm text-neutral-600 dark:text-neutral-300">
        {note.blocks.map((block, i) =>
          block.kind === 'paragraph' ? (
            <p key={i}>
              {block.label && (
                <span className="font-medium">
                  <InlineText text={block.label} />{' '}
                </span>
              )}
              <InlineText text={block.text} />
            </p>
          ) : (
            <ol key={i} className="list-decimal space-y-1 pl-5">
              {block.items.map((item) => (
                <li key={item.label}>
                  <span className="font-medium">{item.label}</span> <InlineText text={item.text} />
                </li>
              ))}
            </ol>
          ),
        )}
      </div>
    </div>
  )
}

// The reference snippets double as the exercise's model solution.
function toExercise(p: Primitive): Exercise {
  return {
    id: p.id,
    starterReact: p.starterReact,
    starterVanilla: p.starterVanilla,
    solutionReact: p.reactSnippet,
    solutionVanilla: p.vanillaSnippet,
    solutionVanillaLanguage: 'javascript',
    testsReact: p.testsReact,
    testsVanilla: p.testsVanilla,
    hints: p.hints,
    vanillaRunner: p.vanillaRunner,
  }
}

// Mounted only when opened: each workspace boots Monaco and, in React mode,
// a Sandpack bundler, which is too heavy to do sixteen times on page load.
function PrimitiveExercise({ primitive }: { primitive: Primitive }) {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<ProgressStatus>('not-started')
  useEffect(() => setStatus(primitiveProgress.getProgress(primitive.id).status), [primitive.id])
  // Mirror saves into the header badge so auto-solve shows up immediately.
  const store = useMemo<ProgressStore>(
    () => ({
      ...primitiveProgress,
      saveProgress: (update) => {
        primitiveProgress.saveProgress(update)
        if (update.status) setStatus(update.status)
      },
    }),
    [],
  )

  return (
    <div className="mt-5 rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">Exercise</p>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[status]}`}>
            {statusLabel[status]}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="rounded-md border border-neutral-300 px-3 py-1 text-sm font-medium hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
        >
          {open ? 'Close exercise' : 'Try it'}
        </button>
      </div>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        Rebuild the concept from a blank stub, then run the tests. Hints appear as tests fail.
      </p>
      {open && (
        <div className="mt-4">
          <ClientOnly fallback={null}>
            <ExerciseWorkspace exercise={toExercise(primitive)} store={store} />
          </ClientOnly>
        </div>
      )}
    </div>
  )
}

export default function Primitives() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Primitives Refresher</h1>
      <p className="mt-2 text-neutral-500 dark:text-neutral-400">
        The core mental-model concepts every machine-coding question draws on, side by side in React and
        vanilla JavaScript.
      </p>

      <div className="mt-8 flex flex-col gap-10">
        {primitives.map((p) => (
          <section key={p.id} id={p.id} className="scroll-mt-20">
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">{p.name}</h2>
            {p.definition && <p className="mt-1 text-neutral-500 dark:text-neutral-400">{p.definition}</p>}

            <div className={`mt-4 grid grid-cols-1 gap-4 ${p.reactSnippet ? 'md:grid-cols-2' : ''}`}>
              {p.reactSnippet && (
                <div>
                  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400">React</p>
                  <ClientOnly fallback={<pre className="overflow-x-auto rounded-md bg-sunken p-3 text-[13px]">{p.reactSnippet}</pre>}>
                    <CodeBlock code={p.reactSnippet} language="jsx" />
                  </ClientOnly>
                </div>
              )}
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400">
                  {p.reactSnippet ? 'Vanilla' : 'JavaScript'}
                </p>
                <ClientOnly fallback={<pre className="overflow-x-auto rounded-md bg-sunken p-3 text-[13px]">{p.vanillaSnippet}</pre>}>
                  <CodeBlock code={p.vanillaSnippet} language="javascript" />
                </ClientOnly>
              </div>
            </div>

            <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">
              <span className="font-medium">Why it matters: </span>
              {p.whyItMatters}
            </p>

            {p.whenToUse && (
              <div className="mt-3">
                <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">When to use it</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-neutral-600 dark:text-neutral-300">
                  {p.whenToUse.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            {p.notes?.map((note) => <NoteSection key={note.title} note={note} />)}

            <PrimitiveExercise primitive={p} />
          </section>
        ))}
      </div>
    </div>
  )
}
