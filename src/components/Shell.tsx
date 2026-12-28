import { Link, useLocation, useRouter } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { dueKeys } from '../items/nav'
import { useReviews } from '../items/review'
import { useSession } from '../lib/session'
import { isAdmin } from '../server/auth'
import { useComboKeys } from '../lib/keys'
import { useOnline } from '../lib/network'
import { finishNotesConnect } from '../lib/notesRepo'
import { startPwa, takeOfflinePath } from '../lib/pwa'
import { useClientValue } from '../lib/useClientValue'
import { AppearancePanel } from './AppearancePanel'
import { InstallButton, OfflineBadge } from './ConnectionStatus'
import { Modal } from './Modal'
import { Toaster } from './Toaster'
import { DialogHost } from './DialogHost'
import { cx, Kbd } from './ui'

const CommandPalette = lazy(() => import('./CommandPalette'))

const links = [
  { to: '/', label: 'Today' },
  { to: '/dsa', label: 'DSA' },
  { to: '/frontend', label: 'Frontend' },
  { to: '/java', label: 'Java' },
  { to: '/review', label: 'Review' },
  { to: '/read', label: 'Read' },
  { to: '/notes', label: 'Notes' },
] as const

// Section highlighting follows the item, not just the URL prefix.
const SECTION_PREFIX: Record<string, RegExp> = {
  '/dsa': /^\/(dsa|problems|mock)(\/|$)/,
  '/frontend': /^\/frontend(\/|$)/,
  '/java': /^\/java(\/|$)/,
}

function isActive(to: string, pathname: string) {
  if (to === '/') return pathname === '/'
  return SECTION_PREFIX[to]?.test(pathname) ?? (pathname === to || pathname.startsWith(`${to}/`))
}

function DueCount() {
  const reviews = useReviews()
  const n = useClientValue(() => dueKeys(reviews).length, 0)
  if (!n) return null
  return (
    <span className="ml-1 rounded-sm bg-mark px-1 text-[11px] font-semibold tabular-nums text-mark-ink" aria-label={`${n} due`}>
      {n}
    </span>
  )
}

// Keys are space-separated caps; anything app-wide is a combination so it
// works inside the code editor too.
function useShortcutRows(): [string, string][] {
  const next = useComboKeys('next').join(' ')
  const prev = useComboKeys('prev').join(' ')
  const unsolved = useComboKeys('unsolved').join(' ')
  const mod = next.startsWith('⌥') ? '⌘' : 'Ctrl'
  return [
    [`${mod} K`, 'Search everything'],
    [next, 'Next item in the current list'],
    [prev, 'Previous item'],
    [unsolved, 'Next unsolved item'],
    [`${mod} ↵`, 'Run code'],
    [`${mod} ⇧ ↵`, 'Submit (DSA problems)'],
    ['Space', 'Flip a flashcard (on deck pages)'],
    ['1 2 3', 'Rate a flashcard: again, hard, good'],
    ['?', 'This help (outside the editor)'],
  ]
}

function KeyboardHelp({ onClose }: { onClose: () => void }) {
  const rows = useShortcutRows()
  return (
    <Modal onClose={onClose} labelledBy="kbd-h" className="w-full max-w-md rounded-lg border border-rule bg-raised p-5 text-ink shadow-xl">
      <div className="flex items-start justify-between gap-4">
        <h2 id="kbd-h" className="font-bold tracking-tight">
          Keyboard shortcuts
        </h2>
        <form method="dialog">
          <button type="submit" data-autofocus className="-mt-1 -mr-1 grid size-8 place-items-center rounded-md text-graphite hover:bg-sunken" aria-label="Close">
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </form>
      </div>
      <dl className="mt-3 divide-y divide-rule text-sm">
        {rows.map(([k, d]) => (
          <div key={k} className="flex items-center justify-between gap-4 py-2">
            <dt className="text-graphite">{d}</dt>
            <dd className="flex gap-1">
              {k.split(' ').filter(Boolean).map((x) => (
                <Kbd key={x}>{x}</Kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}

export function Wordmark() {
  // Two stacked squares: one solved, one due. The board's vocabulary in miniature.
  return (
    <span className="flex items-center gap-2 font-bold tracking-tight text-ink">
      <span className="grid grid-cols-2 gap-[2px]" aria-hidden>
        <span className="size-[7px] rounded-[1.5px] bg-accent" />
        <span className="size-[7px] rounded-[1.5px] bg-accent" />
        <span className="size-[7px] rounded-[1.5px] bg-mark" />
        <span className="size-[7px] rounded-[1.5px] border border-rule-strong" />
      </span>
      <span>PrepBench</span>
    </span>
  )
}

// Opens the appearance settings (theme, colours, corners, type, motion).
function AppearanceButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        popoverTarget="appearance-panel"
        aria-expanded={open}
        className="pb-anchor-appearance pb-press grid size-8 place-items-center rounded-md text-graphite hover:bg-sunken hover:text-ink"
        aria-label="Appearance"
        title="Appearance"
      >
        <svg viewBox="0 0 20 20" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M10 2.75a7.25 7.25 0 1 0 0 14.5c.9 0 1.4-.65 1.4-1.35 0-.4-.18-.75-.42-1.02-.22-.25-.36-.57-.36-.93 0-.75.6-1.35 1.35-1.35h1.6a3.68 3.68 0 0 0 3.68-3.68C17.25 5.6 14.06 2.75 10 2.75Z" />
          <circle cx="6.4" cy="9.2" r="1" fill="currentColor" stroke="none" />
          <circle cx="8.6" cy="6.2" r="1" fill="currentColor" stroke="none" />
          <circle cx="12.2" cy="6.2" r="1" fill="currentColor" stroke="none" />
        </svg>
      </button>
      <div
        id="appearance-panel"
        popover="auto"
        onToggle={(e) => setOpen(e.newState === 'open')}
        className="pb-appearance-panel max-h-[calc(100dvh-4rem)] w-[23rem] overflow-y-auto rounded-xl border border-rule bg-raised p-4 text-ink shadow-[var(--shadow-pop)]"
        aria-label="Appearance"
      >
        {open && <AppearancePanel compact />}
      </div>
    </>
  )
}

function UserMenu() {
  const { user, loading, logout } = useSession()
  const online = useOnline()
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const pathname = useLocation({ select: (l) => l.pathname })
  if (loading) return null
  if (!user)
    return (
      <a href={`/auth/github?next=${encodeURIComponent(pathname)}`} className="inline-flex h-8 items-center rounded-md bg-ink px-3 text-sm font-semibold text-paper hover:opacity-90">
        Sign in
      </a>
    )
  const initial = (user.name || user.login).charAt(0).toUpperCase()
  const close = () => panel.current?.hidePopover()
  // A disclosure, not an ARIA menu: a short list users Tab through. popover="auto"
  // gives light dismiss, Esc and focus return; anchor positioning places it.
  return (
    <>
      <button
        type="button"
        popoverTarget="user-menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        className="pb-anchor-user grid size-8 place-items-center overflow-hidden rounded-full bg-accent-soft text-sm font-semibold text-accent hover:brightness-95"
      >
        {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="size-8" /> : initial}
      </button>
      <div
        id="user-menu"
        ref={panel}
        popover="auto"
        onToggle={(e) => setOpen(e.newState === 'open')}
        className="pb-user-menu w-56 rounded-md border border-rule bg-raised py-1 text-sm text-ink shadow-lg"
      >
        <div className="border-b border-rule px-3 py-2">
          <div className="truncate font-medium">{user.name}</div>
          <div className="truncate text-xs text-graphite">@{user.login}</div>
        </div>
        <Link to="/account" onClick={close} className="block px-3 py-1.5 hover:bg-sunken">
          Account
        </Link>
        {isAdmin(user) && (
          <>
            <Link to="/admin" onClick={close} className="block px-3 py-1.5 hover:bg-sunken">
              Manage users
            </Link>
            <Link to="/admin/content" search={{ item: undefined }} onClick={close} className="block px-3 py-1.5 hover:bg-sunken">
              Edit content
            </Link>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            close()
            logout()
          }}
          aria-disabled={!online || undefined}
          title={online ? undefined : 'Needs an internet connection'}
          className={cx('block w-full px-3 py-1.5 text-left hover:bg-sunken', !online && 'text-faint')}
        >
          Sign out{!online && ' (offline)'}
        </button>
      </div>
    </>
  )
}

function MobileMenu({ onClose }: { onClose: () => void }) {
  const { user, logout } = useSession()
  const online = useOnline()
  const pathname = useLocation({ select: (l) => l.pathname })
  return (
    <Modal onClose={onClose} label="Menu" className="pb-sheet-top w-full border-b border-rule bg-paper px-4 pt-2 pb-3 text-ink shadow-lg md:hidden">
      <div className="flex items-center justify-between">
        <Wordmark />
        <form method="dialog">
          <button type="submit" data-autofocus className="grid size-9 place-items-center rounded-md text-graphite hover:bg-sunken" aria-label="Close menu">
            <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </form>
      </div>
      <nav aria-label="Main">
        <ul className="divide-y divide-rule">
          {links.map((l) => (
            <li key={l.to}>
              <Link
                to={l.to}
                onClick={onClose}
                aria-current={isActive(l.to, pathname) ? 'page' : undefined}
                className={cx('flex items-center py-3 text-base', isActive(l.to, pathname) ? 'font-semibold text-ink' : 'text-graphite')}
              >
                {l.label}
                {l.to === '/review' && <DueCount />}
              </Link>
            </li>
          ))}
          {!user && (
            <li>
              <a href={`/auth/github?next=${encodeURIComponent(pathname)}`} className="block py-3 text-base font-semibold text-ink">
                Sign in with GitHub
              </a>
            </li>
          )}
          {user && (
            <>
              <li>
                <Link to="/account" onClick={onClose} className="block py-3 text-base text-graphite">
                  Account
                </Link>
              </li>
              {isAdmin(user) && (
                <>
                  <li>
                    <Link to="/admin" onClick={onClose} className="block py-3 text-base text-graphite">
                      Manage users
                    </Link>
                  </li>
                  <li>
                    <Link to="/admin/content" search={{ item: undefined }} onClick={onClose} className="block py-3 text-base text-graphite">
                      Edit content
                    </Link>
                  </li>
                </>
              )}
              <li>
                <button
                  type="button"
                  onClick={logout}
                  aria-disabled={!online || undefined}
                  className={cx('block w-full py-3 text-left text-base', online ? 'text-graphite' : 'text-faint')}
                >
                  Sign out{!online && ' (offline)'}
                </button>
              </li>
            </>
          )}
        </ul>
      </nav>
    </Modal>
  )
}

// Pending accounts get the free sample; this says why the rest is locked and
// nothing is saved yet.
function PendingBanner() {
  const { user, approved } = useSession()
  if (!user || approved) return null
  return (
    <div className="shrink-0 border-b border-rule bg-mark/15 px-4 py-1.5 text-center text-[13px] text-ink" role="status">
      Your account is waiting for an admin's approval. Until then you can use the free sample, and progress stays in this browser.{' '}
      <Link to="/account" className="font-semibold underline underline-offset-2">
        Details
      </Link>
    </div>
  )
}

export default function Shell({ children }: { children: ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const pathname = useLocation({ select: (l) => l.pathname })
  const router = useRouter()
  useEffect(() => setMenuOpen(false), [pathname])

  useEffect(() => {
    startPwa()
    // Opened offline on a page that wasn't cached: the service worker booted
    // "/" instead; render the page that was asked for.
    const path = takeOfflinePath()
    if (path && path !== '/') router.history.replace(path)
    // Back from connecting GitHub for notes (token in the URL fragment).
    void finishNotesConnect()
  }, [router])
  const fullBleed = /^\/(problems\/(?!patterns)[^/]+|mock\/session|admin\/content|notes|frontend\/(js|hooks|types|questions)\/[^/]+)\/?$/.test(pathname)
  const bare = pathname === '/login'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      } else if (e.key === '?' && !e.metaKey && !e.ctrlKey) {
        const t = e.target as HTMLElement | null
        if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.closest('.monaco-editor, .cm-editor'))) return
        e.preventDefault()
        setHelpOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (bare) return <div className="min-h-dvh bg-paper text-ink">{children}</div>

  return (
    <div className={cx('flex flex-col bg-paper text-ink', fullBleed ? 'h-dvh' : 'min-h-dvh')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-raised focus:px-3 focus:py-1">
        Skip to content
      </a>
      <header data-pb-header className="sticky top-0 z-30 shrink-0 border-b border-rule bg-paper/85 backdrop-blur-md">
        <div className={cx('mx-auto flex h-12 items-center gap-2 px-4', !fullBleed && 'max-w-6xl')}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="-ml-1 grid size-9 place-items-center rounded-md text-graphite hover:bg-sunken md:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              {menuOpen ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
            </svg>
          </button>
          <Link to="/" className="mr-1 rounded-md md:mr-3" aria-label="PrepBench home">
            <Wordmark />
          </Link>
          <nav className="pb-navbar hidden min-w-0 items-center gap-0.5 text-sm md:flex" aria-label="Main">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                aria-current={isActive(l.to, pathname) ? 'page' : undefined}
                className={cx('flex items-center rounded-md px-2 py-1 whitespace-nowrap transition-colors sm:px-2.5', isActive(l.to, pathname) ? 'font-semibold text-ink' : 'text-graphite hover:bg-sunken hover:text-ink')}
              >
                {l.label}
                {l.to === '/review' && <DueCount />}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <OfflineBadge />
            <InstallButton />
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden h-8 items-center gap-6 rounded-md border border-rule bg-raised px-2.5 text-sm text-faint hover:border-rule-strong lg:flex"
            >
              Search
              <span className="flex gap-0.5">
                <Kbd>⌘</Kbd>
                <Kbd>K</Kbd>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="grid size-8 place-items-center rounded-md text-graphite hover:bg-sunken lg:hidden"
              aria-label="Search"
            >
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <circle cx="9" cy="9" r="5.5" />
                <path d="m13 13 4 4" />
              </svg>
            </button>
            <AppearanceButton />
            <UserMenu />
          </div>
        </div>
      </header>
      <PendingBanner />
      <main id="main" className={cx('flex-1', fullBleed && 'min-h-0')}>
        {children}
      </main>
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}
      {helpOpen && <KeyboardHelp onClose={() => setHelpOpen(false)} />}
      <Toaster />
      <DialogHost />
      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette onClose={() => setPaletteOpen(false)} />
        </Suspense>
      )}
    </div>
  )
}
