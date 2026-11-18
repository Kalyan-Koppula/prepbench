import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { loadArticle } from '../lib/content'
import { ArticlePage } from '../pages/Read'

export const Route = createFileRoute('/read/$slug')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const article = await loadArticle(params.slug)
    if (!article) throw notFound()
    return article
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Article'} · PrepBench` }] }),
  component: () => <ArticlePage article={Route.useLoaderData()} />,
})
