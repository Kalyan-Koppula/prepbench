import { Link } from '@tanstack/react-router'
import { ItemLink } from '../items/ItemNav'
import { MasteryBadge, useMastery } from '../items/mastery'
import { collectionsById, getItem } from '../items/registry'
import { isDone, STATUS_LABEL, useItemStatus, type ItemStatus } from '../items/status'
import { manifest } from '../lib/content'
import { cx } from './ui'

const cellClass: Record<ItemStatus, string> = {
  new: 'border border-rule-strong bg-raised hover:border-accent',
  attempted: 'border border-accent bg-accent-soft',
  solved: 'bg-accent',
  mastered: 'bg-accent ring-2 ring-accent/35',
  due: 'bg-mark ring-1 ring-mark-ink/25',
}

// Every problem as one square, one row per pattern. Cells are 14px with a 6px
// gap so the board sits exactly on the 20px graph-paper grid behind it.
export default function Board() {
  const statusOf = useItemStatus()
  const mastery = useMastery()
  return (
    <div className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
      {manifest.patterns.map((pattern) => {
        const colId = `pattern:${pattern.id}`
        const keys = collectionsById.get(colId)?.keys ?? []
        const solved = keys.filter((k) => isDone(statusOf(k))).length
        return (
          <div key={pattern.id} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3 text-sm leading-5">
              <Link to="/problems/patterns/$id" params={{ id: pattern.id }} className="flex min-w-0 items-center gap-1.5 truncate font-medium text-ink hover:text-accent">
                <span className="truncate">{pattern.title}</span>
                <MasteryBadge tier={mastery(colId).tier} />
              </Link>
              <span className="shrink-0 tabular-nums text-graphite">
                {solved}/{keys.length}
              </span>
            </div>
            <ul className="mt-1.5 flex flex-wrap gap-[6px]" aria-label={`${pattern.title} problems`}>
              {keys.map((k) => {
                const item = getItem(k)!
                const status = statusOf(k)
                return (
                  <li key={k}>
                    <ItemLink
                      item={item}
                      search={{ from: `col:${colId}` }}
                      title={`${item.title} · ${item.difficulty} · ${STATUS_LABEL[status]}`}
                      className={cx('block size-[14px] rounded-[2px] transition-colors pointer-coarse:size-[24px]', cellClass[status])}
                    >
                      <span className="sr-only">
                        {item.title}, {item.difficulty}, {STATUS_LABEL[status]}
                      </span>
                    </ItemLink>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
