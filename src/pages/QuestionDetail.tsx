import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QuestionWorkspace from '../components/QuestionWorkspace'
import { questions } from '../content/questions'
import { getChecked, toggleChecked } from '../lib/checklist'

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
  const [checked, setChecked] = useState(() => getChecked(questionId))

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

export default function QuestionDetail() {
  const { id } = useParams<{ id: string }>()
  const question = questions.find((q) => q.id === id)

  if (!question) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-neutral-500 dark:text-neutral-400">Question not found.</p>
        <Link to="/questions" className="mt-2 inline-block text-sm text-neutral-900 underline dark:text-neutral-100">
          Back to questions
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link to="/questions" className="text-sm text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100">
        ← Questions
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{question.title}</h1>
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          {question.difficulty} · {question.category}
        </span>
      </div>

      <div className="mt-6 flex flex-col gap-8 lg:flex-row">
        <div className="lg:w-2/5">
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400">Problem</h2>
            <p className="mt-2 text-neutral-700 dark:text-neutral-300">{question.problem}</p>
          </section>

          <ChecklistSection
            title="Requirements"
            questionId={question.id}
            prefix="req"
            items={question.requirements}
          />
          <ChecklistSection title="Edge Cases" questionId={question.id} prefix="edge" items={question.edgeCases} />
        </div>

        <div className="lg:w-3/5">
          <QuestionWorkspace key={question.id} question={question} />
        </div>
      </div>
    </div>
  )
}
