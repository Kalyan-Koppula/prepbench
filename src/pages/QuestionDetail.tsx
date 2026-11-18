import { ClientOnly } from '@tanstack/react-router'
import { ItemNavBar, SolvedPanel } from '../items/ItemNav'
import { ItemHeader } from '../fe/FeLayout'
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
      <h2 className="text-[15px] font-semibold">{title}</h2>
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
  const status = questionProgress.useAll()[question.id]?.status
  // Show the rating panel when the tests go green during this visit.
  const [initial, setInitial] = useState<string | undefined>('pending')
  useEffect(() => setInitial(questionProgress.getProgress(question.id).status), [question.id])
  const justSolved = status === 'solved' && initial !== 'pending' && initial !== 'solved'

  return (
    <div>
      <ItemNavBar itemKey={`ui:${question.id}`} />
      <div className="mx-auto max-w-7xl px-4 pt-6 pb-16">
        <ItemHeader title={question.title} difficulty={question.difficulty} frequency="medium" extra={<span className="text-graphite">{question.category}</span>} />

        <div className="max-w-3xl">
          <p className="text-[15.5px] leading-relaxed">{question.problem}</p>
          <ChecklistSection title="Requirements" questionId={question.id} prefix="req" items={question.requirements} />
          <ChecklistSection title="Edge cases" questionId={question.id} prefix="edge" items={question.edgeCases} />
        </div>

        {justSolved && <SolvedPanel className="mt-6 max-w-3xl" itemKey={`ui:${question.id}`} />}

        <div className="mt-8">
          <ClientOnly fallback={<Spinner label="Loading workspace" />}>
            <ExerciseWorkspace key={question.id} exercise={question} store={questionProgress} />
          </ClientOnly>
        </div>
      </div>
    </div>
  )
}
