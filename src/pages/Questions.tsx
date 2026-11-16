import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { questions } from '../content/questions'
import { getAllProgress, type ProgressStatus } from '../lib/progress'

const difficultyColor: Record<string, string> = {
  Easy: 'text-emerald-600 dark:text-emerald-400',
  Medium: 'text-amber-600 dark:text-amber-400',
  Hard: 'text-rose-600 dark:text-rose-400',
}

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

export default function Questions() {
  const [progress, setProgress] = useState(getAllProgress())

  useEffect(() => {
    setProgress(getAllProgress())
  }, [])

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Question Bank</h1>
      <p className="mt-2 text-neutral-500 dark:text-neutral-400">
        {questions.length} machine-coding questions. Pick one and solve it in React or vanilla JS.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {questions.map((q) => {
          const status = progress[q.id]?.status ?? 'not-started'
          return (
            <Link
              key={q.id}
              to={`/frontend/questions/${q.id}`}
              className="flex flex-col gap-2 rounded-lg border border-neutral-200 p-4 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-medium text-neutral-900 dark:text-neutral-100">{q.title}</h2>
                <span className={`rounded-full px-2 py-0.5 text-xs whitespace-nowrap ${statusColor[status]}`}>
                  {statusLabel[status]}
                </span>
              </div>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">{q.category}</p>
              <p className={`text-sm font-medium ${difficultyColor[q.difficulty]}`}>{q.difficulty}</p>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
