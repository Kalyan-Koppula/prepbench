import { validateNavSearch } from '../items/nav'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { ItemNavBar } from '../items/ItemNav'
import { LockedPreview } from '../items/LockedPreview'
import { loadArticle } from '../lib/content'
import { isLocked } from '../lib/contentTypes'
import { pageMeta } from '../lib/seo'
import { ArticlePage } from '../pages/Read'

export const Route = createFileRoute('/read/$slug')({
  validateSearch: validateNavSearch,
  loader: async ({ params }) => {
    const article = await loadArticle(params.slug)
    if (!article) throw notFound()
    return article
  },
  head: ({ loaderData: a }) => ({ meta: pageMeta(a?.title ?? 'Article', a && `<p>${a.summary}</p>`) }),
  component: function ReadPage() {
    const a = Route.useLoaderData()
    if (isLocked(a))
      return (
        <LockedPreview itemKey={`article:${a.slug}`} title={a.title} introHtml={a.introHtml} banner={<ItemNavBar itemKey={`article:${a.slug}`} />}>
          <p className="mt-3 text-sm text-graphite">
            {a.summary} · {a.readMinutes} min read
          </p>
        </LockedPreview>
      )
    return <ArticlePage article={a} />
  },
})
