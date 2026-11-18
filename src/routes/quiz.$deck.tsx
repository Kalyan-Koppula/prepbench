import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { loadQuizDeck } from '../lib/content'
import { DeckPage } from '../pages/Quiz'

export const Route = createFileRoute('/quiz/$deck')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const deck = await loadQuizDeck(params.deck)
    if (!deck) throw notFound()
    return deck
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Quiz'} · PrepBench` }] }),
  component: () => <DeckPage deck={Route.useLoaderData()} />,
})
