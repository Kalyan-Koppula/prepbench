import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 text-center">
      <h1 className="text-4xl font-semibold text-neutral-900 dark:text-neutral-100">PrepBench</h1>
      <p className="mx-auto mt-4 max-w-xl text-neutral-500 dark:text-neutral-400">
        Practice frontend machine-coding interview questions and build fluency in plain
        vanilla JavaScript alongside React.
      </p>
      <div className="mt-8 flex justify-center gap-4">
        <Link
          to="/primitives"
          className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-900 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-100 dark:hover:bg-neutral-900"
        >
          Primitives Refresher
        </Link>
        <Link
          to="/questions"
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
        >
          Start Practicing
        </Link>
      </div>
    </div>
  )
}
