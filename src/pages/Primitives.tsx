import { ClientOnly } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import CodeBlock from '../components/CodeBlock'
import ExerciseWorkspace, { type Exercise } from '../components/ExerciseWorkspace'
import type { Primitive, PrimitiveNote } from '../content/primitives'
import type { LockedPrimitive } from '../lib/content'
import { LockedPreview } from '../items/LockedPreview'
import { primitiveProgress, type ProgressStatus, type ProgressStore } from '../lib/progress'

const statusLabel: Record<ProgressStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  solved: 'Solved',
}

const statusColor: Record<ProgressStatus, string> = {
  'not-started': 'bg-sunken text-graphite',
  'in-progress': 'bg-mark-soft text-mark-ink',
  solved: 'bg-accent-soft text-accent',
}

// Renders `code` and *emphasis* spans inside note text.
function InlineText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\*[^*]+\*)/).map((part, i) => {
        if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
          return (
            <code key={i} className="rounded bg-sunken px-1 font-mono text-[0.9em]">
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
      <h3 className="text-base font-semibold text-ink">{note.title}</h3>
      <div className="mt-2 flex flex-col gap-2 text-sm text-graphite">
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
    <div className="mt-5 rounded-md border border-rule p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-ink">Exercise</p>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[status]}`}>
            {statusLabel[status]}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="rounded-md border border-rule-strong px-3 py-1 text-sm font-medium hover:bg-sunken"
        >
          {open ? 'Close exercise' : 'Try it'}
        </button>
      </div>
      <p className="mt-1 text-sm text-graphite">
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

export default function Primitives({ items }: { items: (Primitive | LockedPrimitive)[] }) {
  const locked = items.filter((p): p is LockedPrimitive => 'locked' in p)
  const primitives = items.filter((p): p is Primitive => !('locked' in p))
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-semibold text-ink">Primitives Refresher</h1>
      <p className="mt-2 text-graphite">
        The core mental-model concepts every machine-coding question draws on, side by side in React and
        vanilla JavaScript.
      </p>

      <div className="mt-8 flex flex-col gap-10">
        {primitives.map((p) => (
          <section key={p.id} id={p.id} className="scroll-mt-20">
            <h2 className="text-lg font-semibold text-ink">{p.name}</h2>
            {p.definition && <p className="mt-1 text-graphite">{p.definition}</p>}

            <div className={`mt-4 grid grid-cols-1 gap-4 ${p.reactSnippet ? 'md:grid-cols-2' : ''}`}>
              {p.reactSnippet && (
                <div>
                  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-faint">React</p>
                  <ClientOnly fallback={<pre className="overflow-x-auto rounded-md bg-sunken p-3 text-[13px]">{p.reactSnippet}</pre>}>
                    <CodeBlock code={p.reactSnippet} language="jsx" />
                  </ClientOnly>
                </div>
              )}
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-faint">
                  {p.reactSnippet ? 'Vanilla' : 'JavaScript'}
                </p>
                <ClientOnly fallback={<pre className="overflow-x-auto rounded-md bg-sunken p-3 text-[13px]">{p.vanillaSnippet}</pre>}>
                  <CodeBlock code={p.vanillaSnippet} language="javascript" />
                </ClientOnly>
              </div>
            </div>

            <p className="mt-3 text-sm text-graphite">
              <span className="font-medium">Why it matters: </span>
              {p.whyItMatters}
            </p>

            {p.whenToUse && (
              <div className="mt-3">
                <p className="text-sm font-medium text-graphite">When to use it</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-graphite">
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
      {locked.length > 0 && (
        <LockedPreview title={`${locked.length} more primitives`}>
          <ul className="mt-4 space-y-2 text-sm">
            {locked.map((p) => (
              <li key={p.id} id={p.id}>
                <span className="font-medium text-ink">{p.name}</span>
                {p.definition && <span className="text-graphite"> · {p.definition}</span>}
              </li>
            ))}
          </ul>
        </LockedPreview>
      )}
    </div>
  )
}
