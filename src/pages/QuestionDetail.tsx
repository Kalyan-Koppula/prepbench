import { ClientOnly, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import ExerciseWorkspace from '../components/ExerciseWorkspace'
import { Spinner } from '../components/ui'
import type { Question } from '../content/questions'
import { getChecked, toggleChecked } from '../lib/checklist'
import { questionProgress } from '../lib/progress'

function ChecklistSection({
  title,
  questionId,
  prefix,
  items,
}: {
  title: string
  questionId: string
  prefix: string
  items: string[]
}) {
  // Loaded after mount: the prerendered HTML can't know what's ticked.
  const [checked, setChecked] = useState(() => new Set<string>())
  useEffect(() => setChecked(getChecked(questionId)), [questionId])

  return (
    <section className="mt-6">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400">{title}</h2>
      <ul className="mt-2 space-y-1.5">
        {items.map((item, i) => {
          const key = `${prefix}-${i}`
          return (
            <li key={key} className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={checked.has(key)}
                onChange={() => setChecked(toggleChecked(questionId, key))}
              />
              <span>{item}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default function QuestionDetail({ question }: { question: Question }) {

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <Link to="/frontend/questions" className="text-sm text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100">
        ← Questions
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{question.title}</h1>
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          {question.difficulty} · {question.category}
        </span>
      </div>

      <div className="mt-6 max-w-3xl">
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400">Problem</h2>
          <p className="mt-2 text-neutral-700 dark:text-neutral-300">{question.problem}</p>
        </section>

        <ChecklistSection title="Requirements" questionId={question.id} prefix="req" items={question.requirements} />
        <ChecklistSection title="Edge Cases" questionId={question.id} prefix="edge" items={question.edgeCases} />
      </div>

      <div className="mt-8">
        <ClientOnly fallback={<Spinner label="Loading workspace" />}>
          <ExerciseWorkspace key={question.id} exercise={question} store={questionProgress} />
        </ClientOnly>
      </div>
    </div>
  )
}
