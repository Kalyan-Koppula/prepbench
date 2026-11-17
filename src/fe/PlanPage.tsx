import { Link } from '@tanstack/react-router'
import { useMemo } from 'react'
import { cx, ProgressBar, StatusSquare, type Status } from '../components/ui'
import { questions } from '../content/questions'
import { useDsaProgress } from '../dsa/progress'
import { manifest, problemsBySlug } from '../lib/content'
import type { Plan, PlanItem } from '../lib/contentTypes'
import { questionProgress } from '../lib/progress'
import { isLearned, useQuizProgress } from '../lib/quiz'
import { feKey, markRead, useFeProgress } from './progress'

const KIND_LABEL: Record<PlanItem['kind'], string> = {
  read: 'Read',
  js: 'JS coding',
  output: 'Output',
  deck: 'Flashcards',
  hook: 'React hook',
  type: 'TS types',
  ui: 'UI coding',
  problem: 'DSA',
}

interface Resolved {
  item: PlanItem
  title: string
  status: Status
  detail?: string
  link: { to: string; params?: Record<string, string> }
}

export function usePlanResolver() {
  const fe = useFeProgress()
  const quiz = useQuizProgress()
  const dsa = useDsaProgress()
  const ui = questionProgress.useAll()

  return useMemo(() => {
    const f = manifest.frontend
    const titles = {
      read: new Map(manifest.articles.map((a) => [a.slug, a.title])),
      js: new Map(f.jsQuestions.map((q) => [q.slug, q.title])),
      output: new Map(f.outputQuestions.map((q) => [q.slug, q.title])),
      hook: new Map(f.hooks.map((q) => [q.slug, q.title])),
      type: new Map(f.typeChallenges.map((q) => [q.slug, q.title])),
      deck: new Map(manifest.quizDecks.map((d) => [d.id, d.title])),
      ui: new Map(questions.map((q) => [q.id, q.title])),
      problem: new Map([...problemsBySlug].map(([k, v]) => [k, v.title])),
    }
    const feStatus = (k: string): Status => (!fe[k] ? 'todo' : fe[k].status === 'solved' ? 'solved' : 'attempted')

    return (item: PlanItem): Resolved => {
      const title = titles[item.kind].get(item.ref) ?? item.ref
      switch (item.kind) {
        case 'read':
          return { item, title, status: fe[feKey('read', item.ref)] ? 'solved' : 'todo', link: { to: '/read/$slug', params: { slug: item.ref } } }
        case 'js':
          return { item, title, status: feStatus(feKey('js', item.ref)), link: { to: '/frontend/js/$slug', params: { slug: item.ref } } }
        case 'output':
          return { item, title, status: feStatus(feKey('output', item.ref)), link: { to: '/frontend/output/$slug', params: { slug: item.ref } } }
        case 'hook':
          return { item, title, status: feStatus(feKey('hook', item.ref)), link: { to: '/frontend/hooks/$slug', params: { slug: item.ref } } }
        case 'type':
          return { item, title, status: feStatus(feKey('type', item.ref)), link: { to: '/frontend/types/$slug', params: { slug: item.ref } } }
        case 'deck': {
          const meta = manifest.quizDecks.find((d) => d.id === item.ref)
          const records = Object.values(quiz).filter((r) => r.deck === item.ref)
          const learned = records.filter(isLearned).length
          const total = meta?.cardCount ?? 0
          const status: Status = total && learned >= Math.ceil(total * 0.8) ? 'solved' : records.length ? 'attempted' : 'todo'
          return { item, title, status, detail: `${learned}/${total} learned`, link: { to: '/quiz/$deck', params: { deck: item.ref } } }
        }
        case 'ui': {
          const s = ui[item.ref]?.status
          return { item, title, status: s === 'solved' ? 'solved' : s === 'in-progress' ? 'attempted' : 'todo', link: { to: '/frontend/questions/$id', params: { id: item.ref } } }
        }
        case 'problem': {
          const r = dsa[item.ref]
          return { item, title, status: !r ? 'todo' : r.status === 'solved' ? 'solved' : 'attempted', link: { to: '/problems/$slug', params: { slug: item.ref } } }
        }
      }
    }
  }, [fe, quiz, dsa, ui])
}

export function planProgress(plan: Plan, resolve: ReturnType<typeof usePlanResolver>) {
  const items = plan.sections.flatMap((s) => s.items)
  const done = items.filter((i) => resolve(i).status === 'solved').length
  return { done, total: items.length }
}

export default function PlanPage({ plan }: { plan: Plan }) {
  const resolve = usePlanResolver()
  const { done, total } = planProgress(plan, resolve)
  const nextSection = plan.sections.findIndex((s) => s.items.some((i) => resolve(i).status !== 'solved'))

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24">
      <header className="pt-10 pb-6">
        <Link to="/frontend" className="text-sm text-graphite hover:text-ink">
          Frontend
        </Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{plan.title}</h1>
        <p className="mt-1 text-graphite">{plan.summary}</p>
        <div className="mt-3 flex items-center gap-3 text-sm tabular-nums text-graphite">
          {done}/{total} done
          <ProgressBar value={done} total={total} className="w-48" />
        </div>
      </header>
      {plan.introHtml.trim() && <div className="prose mb-8" dangerouslySetInnerHTML={{ __html: plan.introHtml }} />}
      <ol className="space-y-8">
        {plan.sections.map((section, si) => {
          const resolved = section.items.map(resolve)
          const sectionDone = resolved.filter((r) => r.status === 'solved').length
          return (
            <li key={si} aria-labelledby={`s-${si}`} className={cx(si === nextSection && 'rounded-lg border border-mark bg-raised p-4')}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 id={`s-${si}`} className="font-bold tracking-tight">
                  {section.title}
                  {si === nextSection && <span className="ml-2 bg-mark px-1 text-xs font-medium text-mark-ink">Up next</span>}
                </h2>
                <span className="shrink-0 text-sm tabular-nums text-graphite">
                  {sectionDone}/{resolved.length}
                </span>
              </div>
              <ul className="mt-2">
                {resolved.map((r, i) => (
                  <li key={i} className="flex items-center gap-3 border-b border-rule py-2 last:border-0">
                    {r.item.kind === 'read' ? (
                      <button type="button" onClick={() => markRead(r.item.ref, r.status !== 'solved')} aria-label={r.status === 'solved' ? `Mark ${r.title} as unread` : `Mark ${r.title} as read`} className="shrink-0">
                        <StatusSquare status={r.status} />
                      </button>
                    ) : (
                      <StatusSquare status={r.status} />
                    )}
                    <span className="w-24 shrink-0 text-xs text-faint">{KIND_LABEL[r.item.kind]}</span>
                    <Link to={r.link.to} params={r.link.params} className={cx('min-w-0 flex-1 truncate hover:text-accent', r.status === 'solved' && 'text-graphite')}>
                      {r.title}
                    </Link>
                    {r.detail && <span className="shrink-0 text-xs text-graphite">{r.detail}</span>}
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
