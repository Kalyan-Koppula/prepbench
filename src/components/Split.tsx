import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from './ui'

interface SplitProps {
  direction: 'row' | 'column'
  storageKey: string
  initial: number // fraction for the first pane, 0..1
  min?: number
  max?: number
  first: ReactNode
  second: ReactNode
  className?: string
}

function readFraction(key: string, fallback: number) {
  try {
    const v = Number(localStorage.getItem(key))
    return v > 0 && v < 1 ? v : fallback
  } catch {
    return fallback
  }
}

// Two resizable panes. The handle works with pointer drag and arrow keys.
export default function Split({ direction, storageKey, initial, min = 0.2, max = 0.8, first, second, className }: SplitProps) {
  const [fraction, setFraction] = useState(initial)
  // Restore the saved size after hydration so server and client HTML match.
  useEffect(() => {
    setFraction(readFraction(storageKey, initial))
  }, [storageKey, initial])
  const ref = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const row = direction === 'row'

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(fraction))
    } catch {
      // Not persisted; fine.
    }
  }, [storageKey, fraction])

  const clamp = useCallback((f: number) => Math.min(max, Math.max(min, f)), [min, max])

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const f = row ? (e.clientX - rect.left) / rect.width : (e.clientY - rect.top) / rect.height
    setFraction(clamp(f))
  }

  return (
    <div
      ref={ref}
      className={cx('flex min-h-0 min-w-0', row ? 'flex-row' : 'flex-col', className)}
      onPointerMove={onPointerMove}
      onPointerUp={() => (dragging.current = false)}
    >
      <div className="min-h-0 min-w-0 overflow-hidden" style={{ flexBasis: `${fraction * 100}%`, flexGrow: 0, flexShrink: 0 }}>
        {first}
      </div>
      <div
        role="separator"
        aria-orientation={row ? 'vertical' : 'horizontal'}
        aria-valuemin={min * 100}
        aria-valuemax={max * 100}
        aria-valuenow={Math.round(fraction * 100)}
        aria-label="Resize panes"
        tabIndex={0}
        onPointerDown={(e) => {
          dragging.current = true
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => {
          dragging.current = false
          ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
        }}
        onKeyDown={(e) => {
          const dec = row ? 'ArrowLeft' : 'ArrowUp'
          const inc = row ? 'ArrowRight' : 'ArrowDown'
          if (e.key === dec) setFraction((f) => clamp(f - 0.03))
          if (e.key === inc) setFraction((f) => clamp(f + 0.03))
        }}
        className={cx(
          'group relative z-10 shrink-0 bg-rule hover:bg-accent focus-visible:bg-accent',
          row ? 'w-px cursor-col-resize' : 'h-px cursor-row-resize',
        )}
      >
        <span className={cx('absolute', row ? 'inset-y-0 -left-1.5 -right-1.5' : 'inset-x-0 -top-1.5 -bottom-1.5')} />
      </div>
      <div className="min-h-0 min-w-0 flex-1 overflow-hidden">{second}</div>
    </div>
  )
}
