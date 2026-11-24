// What a locked item shows to someone without full access: enough to know
// what it is (and for search engines to index), the free items next to it,
// and how to unlock the rest.
import { Link, useLocation, useRouter } from '@tanstack/react-router'
import { useEffect, type ReactNode } from 'react'
import { DifficultyText } from '../components/ui'
import { freeKeys } from '../lib/content'
import type { Difficulty } from '../lib/contentTypes'
import { useSession } from '../lib/session'
import { hasFullAccess } from '../server/auth'
import { collectionsById, getItem, itemRoute, KIND_LABEL } from './registry'

export function LockedPreview({
  itemKey,
  title,
  difficulty,
  tags = [],
  introHtml,
  children,
  banner,
}: {
  itemKey?: string
  title: string
  difficulty?: Difficulty
  tags?: string[]
  introHtml?: string
  children?: ReactNode
  banner?: ReactNode
}) {
  const { user, loading } = useSession()
  const router = useRouter()
  const path = useLocation({ select: (l) => l.pathname })
  const full = hasFullAccess(user)
  // Full access but holding a preview (a page cached while signed out, or
  // opened offline): run the loader again in the browser for the full item.
  useEffect(() => {
    if (full) void router.invalidate()
  }, [full, router])

  const item = itemKey ? getItem(itemKey) : undefined
  const collection = item ? collectionsById.get(item.collection) : undefined
  const free = (collection?.keys ?? []).filter((k) => freeKeys.has(k)).map((k) => getItem(k)!)
  const signIn = `/auth/github?next=${encodeURIComponent(path)}`

  return (
    <div>
      {banner}
      <div className="mx-auto max-w-3xl px-4 pt-6 pb-20">
        <p className="text-xs font-semibold tracking-wide text-graphite uppercase">{item ? KIND_LABEL[item.kind] : 'Members only'}</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{title}</h1>
        {(difficulty || tags.length > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-graphite">
            {difficulty && <DifficultyText value={difficulty} />}
            {tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        )}
        {introHtml && <div className="prose mt-5" dangerouslySetInnerHTML={{ __html: introHtml }} />}
        {children}

        <section className="mt-8 rounded-lg border border-rule bg-raised p-5" aria-labelledby="locked-h">
          <h2 id="locked-h" className="text-base font-semibold">
            {full ? 'Loading the full version…' : user ? 'Waiting for approval' : 'Sign in to open the rest'}
          </h2>
          {!full && (
            <p className="mt-1 text-sm text-graphite">
              {user
                ? 'An admin approves new accounts. Until then you can use the free sample in every section, and your progress stays in this browser.'
                : 'The full statement, tests, hints and editorial are for signed-in members. Signing in uses your GitHub account and only reads your public profile.'}
            </p>
          )}
          {!user && !loading && (
            <a href={signIn} className="mt-4 inline-flex h-9 items-center rounded-md bg-ink px-4 text-sm font-semibold text-paper hover:opacity-90">
              Continue with GitHub
            </a>
          )}
        </section>

        {free.length > 0 && (
          <section className="mt-8" aria-labelledby="free-h">
            <h2 id="free-h" className="text-sm font-semibold">
              Free in {collection?.title}
            </h2>
            <ul className="mt-2 divide-y divide-rule border-y border-rule">
              {free.map((f) => (
                <li key={f.key}>
                  <Link {...itemRoute(f)} className="flex items-center gap-3 px-1 py-2.5 text-sm hover:bg-sunken">
                    <span className="flex-1">{f.title}</span>
                    {f.difficulty && <DifficultyText value={f.difficulty} />}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
