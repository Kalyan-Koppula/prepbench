import { useCallback } from 'react'
import { cx } from '../components/ui'
import { collectionsById, getItem } from './registry'
import { useReviews } from './review'
import { isDone, useItemStatus } from './status'

// Mastery tiers per collection (pattern, category, module):
//   Bronze — 30% solved
//   Silver — 60% solved, including a Hard if the collection has one, and
//            at least half of the solved items not overdue
//   Gold   — 90% solved, half of them mastered (3+ review rungs), none overdue
export type Tier = 'none' | 'bronze' | 'silver' | 'gold'

export interface Mastery {
  tier: Tier
  solved: number
  total: number
  mastered: number
  due: number
  nextTier?: { tier: Tier; hint: string }
}

export function useMastery() {
  const statusOf = useItemStatus()
  const reviews = useReviews()
  return useCallback(
    (collectionId: string): Mastery => {
      const keys = (collectionsById.get(collectionId)?.keys ?? []).filter((k) => getItem(k)?.gradable)
      const total = keys.length
      if (!total) return { tier: 'none', solved: 0, total: 0, mastered: 0, due: 0 }
      const statuses = keys.map((k) => statusOf(k))
      const solvedKeys = keys.filter((_, i) => isDone(statuses[i]) || statuses[i] === 'due')
      const solved = solvedKeys.length
      const mastered = statuses.filter((s) => s === 'mastered').length
      const due = statuses.filter((s) => s === 'due').length
      const hasHard = keys.some((k) => getItem(k)?.difficulty === 'Hard')
      const hardSolved = solvedKeys.some((k) => getItem(k)?.difficulty === 'Hard')
      const pct = solved / total
      void reviews
      let tier: Tier = 'none'
      if (pct >= 0.3) tier = 'bronze'
      if (pct >= 0.6 && (!hasHard || hardSolved) && due <= solved / 2) tier = 'silver'
      if (pct >= 0.9 && mastered >= solved / 2 && due === 0) tier = 'gold'
      const need = (frac: number) => Math.max(0, Math.ceil(frac * total) - solved)
      const nextTier =
        tier === 'none'
          ? { tier: 'bronze' as Tier, hint: `Solve ${need(0.3)} more` }
          : tier === 'bronze'
            ? { tier: 'silver' as Tier, hint: need(0.6) ? `Solve ${need(0.6)} more${hasHard && !hardSolved ? ', including a Hard' : ''}` : hasHard && !hardSolved ? 'Solve a Hard' : 'Clear overdue reviews' }
            : tier === 'silver'
              ? { tier: 'gold' as Tier, hint: need(0.9) ? `Solve ${need(0.9)} more` : due ? 'Clear overdue reviews' : `Master ${Math.max(0, Math.ceil(solved / 2) - mastered)} more` }
              : undefined
      return { tier, solved, total, mastered, due, nextTier }
    },
    [statusOf, reviews],
  )
}

const TIER_STYLE: Record<Exclude<Tier, 'none'>, { label: string; className: string }> = {
  bronze: { label: 'Bronze', className: 'bg-[#c98a4b]' },
  silver: { label: 'Silver', className: 'bg-[#9aa4b5]' },
  gold: { label: 'Gold', className: 'bg-[#e0b13a]' },
}

export function MasteryBadge({ tier, className, withLabel = false }: { tier: Tier; className?: string; withLabel?: boolean }) {
  if (tier === 'none') return null
  const t = TIER_STYLE[tier]
  return (
    <span className={cx('inline-flex shrink-0 items-center gap-1', className)} title={`${t.label} mastery`}>
      <span aria-hidden className={cx('inline-block size-2.5 rounded-full ring-1 ring-ink/10', t.className)} />
      {withLabel ? <span className="text-xs text-graphite">{t.label}</span> : <span className="sr-only">{t.label} mastery</span>}
    </span>
  )
}
