import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { ItemNavBar } from '../items/ItemNav'
import { LockedPreview } from '../items/LockedPreview'
import { loadQuizDeck } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'
import { DeckPage } from '../pages/Quiz'

export const Route = createFileRoute('/quiz/$deck')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const deck = await loadQuizDeck(params.deck)
    if (!deck) throw notFound()
    return deck
  },
  head: ({ loaderData: d }) => ({ meta: pageMeta(d?.title ?? 'Quiz', d && `<p>${d.summary}</p>`) }),
  component: function QuizPage() {
    const d = Route.useLoaderData()
    if (isLocked(d))
      return (
        <LockedPreview itemKey={`deck:${d.id}`} title={d.title} banner={<ItemNavBar itemKey={`deck:${d.id}`} />}>
          <p className="mt-3 text-sm text-graphite">
            {d.summary} · {d.cardCount} cards
          </p>
        </LockedPreview>
      )
    return <DeckPage deck={d} />
  },
})
