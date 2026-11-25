import { useState } from 'react'
import { useOnline } from '../lib/network'
import { NEEDS_CONNECTION, WORKS_OFFLINE } from '../lib/offline'
import { useInstallPrompt, useOffline } from '../lib/pwa'

// Header pill shown while offline; opens a panel listing what still works.
export function OfflineBadge() {
  const online = useOnline()
  const saved = useOffline().enabled
  const [open, setOpen] = useState(false)
  if (online) return null
  return (
    <>
      <button
        type="button"
        popoverTarget="offline-panel"
        aria-expanded={open}
        className="pb-anchor-offline flex h-7 items-center gap-1.5 rounded-full border border-rule bg-raised px-2.5 text-xs font-semibold text-graphite hover:border-rule-strong hover:text-ink"
      >
        <span className="size-1.5 rounded-full bg-mark" aria-hidden />
        Offline
      </button>
      <div
        id="offline-panel"
        popover="auto"
        onToggle={(e) => setOpen(e.newState === 'open')}
        className="pb-offline-panel w-80 rounded-md border border-rule bg-raised p-4 text-sm text-ink shadow-lg"
      >
        <p className="font-semibold">You're offline</p>
        <p className="mt-1 text-[13px] text-graphite">Your progress is saved on this device and syncs when you reconnect.</p>
        {!saved && (
          <p className="mt-2 text-[13px] text-graphite">
            PrepBench isn't saved for offline use on this device, so only pages you've already opened are available. Turn it on in Account next time you're online.
          </p>
        )}
        <h3 className="mt-3 text-xs font-semibold tracking-wide text-faint uppercase">{saved ? 'Works offline' : 'Works offline once saved'}</h3>
        <ul className="mt-1 space-y-1">
          {WORKS_OFFLINE.map((f) => (
            <li key={f} className="flex gap-2">
              <span className="text-pass" aria-hidden>
                ✓
              </span>
              {f}
            </li>
          ))}
        </ul>
        <h3 className="mt-3 text-xs font-semibold tracking-wide text-faint uppercase">Needs a connection</h3>
        <ul className="mt-1 space-y-1.5">
          {NEEDS_CONNECTION.map((f) => (
            <li key={f.label} className="flex gap-2">
              <span className="text-faint" aria-hidden>
                –
              </span>
              <span>
                {f.label}
                <span className="block text-xs text-graphite">{f.note}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

// Shown in Chromium browsers once the app is installable (desktop PWA).
export function InstallButton() {
  const install = useInstallPrompt()
  if (!install) return null
  return (
    <button
      type="button"
      onClick={() => void install()}
      className="hidden h-8 items-center gap-1.5 rounded-md px-2 text-sm text-graphite hover:bg-sunken hover:text-ink md:flex"
      title="Install PrepBench as a desktop app"
    >
      <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        <path d="M10 3v9m0 0-3.5-3.5M10 12l3.5-3.5M4 14v2h12v-2" />
      </svg>
      Install app
    </button>
  )
}
