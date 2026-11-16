import { createFileRoute } from '@tanstack/react-router'
import ProblemList from '../pages/ProblemList'

type Search = { difficulty?: string; list?: string; status?: string }

const pick = (v: unknown) => (typeof v === 'string' && v && v !== 'all' ? v : undefined)

export const Route = createFileRoute('/problems/')({
  validateSearch: (s: Record<string, unknown>): Search => ({ difficulty: pick(s.difficulty), list: pick(s.list), status: pick(s.status) }),
  head: () => ({ meta: [{ title: 'Problems · PrepBench' }] }),
  component: ProblemList,
})
