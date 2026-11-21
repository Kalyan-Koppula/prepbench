import { useEffect, useRef } from 'react'
import { useXpToasts } from '../items/gamify'
import { useOnline } from '../lib/network'
import { dismissToast, toast, useToasts, type ToastTone } from '../lib/toast'
import { cx } from './ui'

const TONE: Record<ToastTone, string> = {
  xp: 'bg-ink text-paper px-3 py-1.5 font-semibold',
  'xp-strong': 'bg-mark text-mark-ink px-3 py-1.5 font-semibold',
  info: 'border border-rule bg-raised text-ink',
  success: 'border border-rule bg-raised text-ink',
  warn: 'border border-rule bg-raised text-ink',
}

const DOT: Partial<Record<ToastTone, string>> = {
  info: 'bg-accent',
  success: 'bg-pass',
  warn: 'bg-mark',
}

// Tells the user when the connection drops or returns, and what that means.
// Once per offline spell: reloading while still offline doesn't repeat it.
const SHOWN_KEY = 'prepbench-offline-notice'

function noticeShown(value?: boolean) {
  try {
    if (value === undefined) return sessionStorage.getItem(SHOWN_KEY) === '1'
    if (value) sessionStorage.setItem(SHOWN_KEY, '1')
    else sessionStorage.removeItem(SHOWN_KEY)
  } catch {
    // ignore
  }
  return false
}

function useConnectivityToasts() {
  const online = useOnline()
  const prev = useRef(true)
  useEffect(() => {
    if (prev.current === online) return
    prev.current = online
    if (!online) {
      if (noticeShown()) return
      noticeShown(true)
      toast("You're offline", {
        id: 'network',
        tone: 'warn',
        duration: 9000,
        detail: 'Problems, articles, decks and the code runners keep working, and progress saves on this device. Sync, stats, React sandboxes and account changes are paused. Click Offline in the header for details.',
      })
    } else {
      noticeShown(false)
      toast('Back online', { id: 'network', tone: 'success', detail: 'Syncing your progress.', duration: 3500 })
    }
  }, [online])
}

export function Toaster() {
  const toasts = useToasts()
  useXpToasts()
  useConnectivityToasts()

  // The live region stays mounted even when empty: screen readers only announce
  // changes inside a region that already existed.
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex max-w-[min(24rem,calc(100vw-2rem))] flex-col items-end gap-2" role="status" aria-live="polite">
      {toasts.map((t) => {
        const plain = t.tone === 'xp' || t.tone === 'xp-strong'
        return (
          <div key={t.id} className={cx('animate-[pb-toast_.25s_ease-out] rounded-md text-sm shadow-lg', TONE[t.tone], !plain && 'pointer-events-auto w-full p-3')}>
            {plain ? (
              t.text
            ) : (
              <div className="flex items-start gap-2.5">
                <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', DOT[t.tone])} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{t.text}</p>
                  {t.detail && <p className="mt-0.5 text-[13px] text-graphite">{t.detail}</p>}
                  {t.action && (
                    <button
                      type="button"
                      onClick={() => {
                        dismissToast(t.id)
                        t.action?.onClick()
                      }}
                      className="mt-2 rounded-md bg-accent px-2.5 py-1 text-[13px] font-semibold text-accent-ink hover:brightness-110"
                    >
                      {t.action.label}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="-mt-1 -mr-1 grid size-7 shrink-0 place-items-center rounded-md text-graphite hover:bg-sunken"
                  aria-label="Dismiss"
                >
                  <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M5 5l10 10M15 5L5 15" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
