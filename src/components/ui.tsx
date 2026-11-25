import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { Difficulty } from '../lib/contentTypes'
import type { ProblemRecord } from '../dsa/progress'
import { isDue } from '../dsa/progress'

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

const difficultyClass: Record<Difficulty, string> = {
  Easy: 'text-easy',
  Medium: 'text-medium',
  Hard: 'text-hard',
}

export function DifficultyText({ value, className }: { value: Difficulty; className?: string }) {
  return <span className={cx('font-medium', difficultyClass[value], className)}>{value}</span>
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'mark' | 'danger'
const variantClass: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:brightness-110 disabled:opacity-50',
  secondary: 'border border-rule-strong bg-raised text-ink hover:border-graphite disabled:opacity-50',
  ghost: 'text-graphite hover:text-ink hover:bg-sunken disabled:opacity-50',
  mark: 'bg-mark text-mark-ink hover:brightness-95',
  danger: 'bg-fail text-white hover:brightness-110 disabled:opacity-50',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        'pb-press inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-[filter,border-color,background-color,scale] disabled:cursor-not-allowed',
        size === 'sm' ? 'h-7 px-2.5 text-[13px]' : 'h-9 px-3.5 text-sm',
        variantClass[variant],
        className,
      )}
    />
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-rule-strong bg-raised px-1 text-[11px] leading-4 text-graphite">{children}</kbd>
  )
}

export type Status = 'todo' | 'new' | 'attempted' | 'solved' | 'due' | 'mastered'

export function statusOf(r: ProblemRecord | undefined, now = Date.now()): Status {
  if (!r) return 'todo'
  if (r.status === 'solved') return isDue(r, now) ? 'due' : 'solved'
  return 'attempted'
}

const statusLabel: Record<Status, string> = {
  todo: 'Not started',
  new: 'Not started',
  mastered: 'Mastered',
  attempted: 'Attempted',
  solved: 'Solved',
  due: 'Due for review',
}

// The same square used on the home board, so status reads the same everywhere.
export function StatusSquare({ status, className }: { status: Status; className?: string }) {
  return (
    <span
      role="img"
      aria-label={statusLabel[status]}
      title={statusLabel[status]}
      className={cx(
        'inline-block size-3 shrink-0 rounded-[2px]',
        status === 'todo' && 'border border-rule-strong',
        status === 'attempted' && 'border border-accent bg-accent-soft',
        status === 'solved' && 'bg-accent',
        status === 'due' && 'bg-mark ring-1 ring-mark-ink/30',
        (status === 'todo' || status === 'new') && 'border border-rule-strong',
        status === 'mastered' && 'bg-accent ring-2 ring-accent/35 ring-offset-1 ring-offset-paper',
        className,
      )}
    />
  )
}

export function ProgressBar({ value, total, className }: { value: number; total: number; className?: string }) {
  const pct = total ? Math.round((value / total) * 100) : 0
  return (
    <div
      className={cx('h-1 overflow-hidden rounded-full bg-sunken', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
    >
      {/* scaleX, not width: the fill animates on the compositor. */}
      <div className="pb-fill h-full w-full origin-left rounded-full bg-accent" style={{ scale: `${pct / 100} 1` }} />
    </div>
  )
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 p-8 text-sm text-graphite" role="status">
      <span className="size-3 animate-pulse rounded-[2px] bg-accent" />
      {label}…
    </div>
  )
}
