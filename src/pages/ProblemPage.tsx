import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Spinner } from '../components/ui'
import Workspace from '../dsa/Workspace'
import { loadProblem } from '../lib/content'
import type { ProblemData } from '../lib/contentTypes'

export function useProblem(slug: string) {
  const [state, setState] = useState<{ slug: string; data: ProblemData | null } | null>(null)
  useEffect(() => {
    let live = true
    loadProblem(slug).then((data) => live && setState({ slug, data }))
    return () => {
      live = false
    }
  }, [slug])
  return state?.slug === slug ? state : null
}

export default function ProblemPage() {
  const { slug = '' } = useParams()
  const state = useProblem(slug)

  useEffect(() => {
    if (state?.data) document.title = `${state.data.title} · PrepBench`
    return () => {
      document.title = 'PrepBench'
    }
  }, [state])

  if (!state) return <Spinner label="Loading problem" />
  if (!state.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <p>There's no problem called “{slug}”.</p>
        <Link to="/problems" className="text-accent underline">
          See all problems
        </Link>
      </div>
    )
  }
  return <Workspace key={slug} problem={state.data} />
}
