import { useCallback, useMemo } from 'react'
import { useDsaProgress } from '../dsa/progress'
import { feKey, useFeProgress } from '../fe/progress'
import { manifest } from '../lib/content'
import { useExerciseProgress } from '../lib/exercises'
import { questionProgress } from '../lib/progress'
import { isLearned, useQuizProgress } from '../lib/quiz'
import { getItem, type Item } from './registry'
import { isDue, isMastered, useReviews } from './review'

// One status ladder for every item:
// new → attempted → solved → due (review time) → mastered (3+ rungs up).
export type ItemStatus = 'new' | 'attempted' | 'solved' | 'due' | 'mastered'

export const STATUS_LABEL: Record<ItemStatus, string> = {
  new: 'Not started',
  attempted: 'Attempted',
  solved: 'Solved',
  due: 'Due for review',
  mastered: 'Mastered',
}

export function useItemStatus() {
  const dsa = useDsaProgress()
  const fe = useFeProgress()
  const ui = questionProgress.useAll()
  const java = useExerciseProgress()
  const quiz = useQuizProgress()
  const reviews = useReviews()

  const deckProgress = useMemo(() => {
    const learned = new Map<string, number>()
    const seen = new Map<string, number>()
    for (const r of Object.values(quiz)) {
      seen.set(r.deck, (seen.get(r.deck) ?? 0) + 1)
      if (isLearned(r)) learned.set(r.deck, (learned.get(r.deck) ?? 0) + 1)
    }
    return { learned, seen }
  }, [quiz])

  const completion = useCallback(
    (item: Item): 'new' | 'attempted' | 'solved' => {
      switch (item.kind) {
        case 'dsa': {
          const r = dsa[item.slug]
          return !r ? 'new' : r.status === 'solved' ? 'solved' : 'attempted'
        }
        case 'js':
        case 'output':
        case 'hook':
        case 'type': {
          const r = fe[feKey(item.kind, item.slug)]
          return !r ? 'new' : r.status === 'solved' ? 'solved' : 'attempted'
        }
        case 'ui': {
          const s = ui[item.slug]?.status
          return s === 'solved' ? 'solved' : s === 'in-progress' ? 'attempted' : 'new'
        }
        case 'java':
          return java[item.slug]?.done ? 'solved' : 'new'
        case 'article':
          return fe[feKey('read', item.slug)] ? 'solved' : 'new'
        case 'deck': {
          const total = manifest.quizDecks.find((d) => d.id === item.slug)?.cardCount ?? 0
          const learned = deckProgress.learned.get(item.slug) ?? 0
          return total && learned >= Math.ceil(total * 0.8) ? 'solved' : deckProgress.seen.get(item.slug) ? 'attempted' : 'new'
        }
      }
    },
    [dsa, fe, ui, java, deckProgress],
  )

  return useCallback(
    (keyOrItem: string | Item): ItemStatus => {
      const item = typeof keyOrItem === 'string' ? getItem(keyOrItem) : keyOrItem
      if (!item) return 'new'
      const c = completion(item)
      const rev = reviews[item.key]
      if (rev && isDue(rev)) return 'due'
      if (c === 'solved' && isMastered(rev)) return 'mastered'
      return c
    },
    [completion, reviews],
  )
}

export type StatusOf = ReturnType<typeof useItemStatus>
export const isDone = (s: ItemStatus) => s === 'solved' || s === 'mastered'
