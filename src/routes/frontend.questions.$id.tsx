import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { questions } from '../content/questions'
import QuestionDetail from '../pages/QuestionDetail'

export const Route = createFileRoute('/frontend/questions/$id')({
  validateSearch: validateNavSearch,
  loader: ({ params }) => {
    const question = questions.find((q) => q.id === params.id)
    if (!question) throw notFound()
    return question
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Question'} · PrepBench` }] }),
  component: () => <QuestionDetail question={Route.useLoaderData()} />,
})
