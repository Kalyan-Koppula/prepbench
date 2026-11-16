import { lazy, Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { setTheme, useTheme } from '../lib/theme'
import { cx, Kbd } from './ui'

const CommandPalette = lazy(() => import('./CommandPalette'))

const links = [
  { to: '/', label: 'Today', end: true },
  { to: '/problems', label: 'Problems' },
  { to: '/mock', label: 'Mock' },
  { to: '/frontend', label: 'Frontend' },
  { to: '/read', label: 'Read' },
]

function Wordmark() {
  // Two stacked squares: one solved, one due. The board's vocabulary in miniature.
  return (
    <span className="flex items-center gap-2 font-bold tracking-tight text-ink">
      <span className="grid grid-cols-2 gap-[2px]" aria-hidden>
        <span className="size-[7px] rounded-[1.5px] bg-accent" />
        <span className="size-[7px] rounded-[1.5px] bg-accent" />
        <span className="size-[7px] rounded-[1.5px] bg-mark" />
        <span className="size-[7px] rounded-[1.5px] border border-rule-strong" />
      </span>
      <span className="hidden sm:inline">PrepBench</span>
    </span>
  )
}

function ThemeToggle() {
  const theme = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className="grid size-8 place-items-center rounded-md text-graphite hover:bg-sunken hover:text-ink"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      {theme === 'dark' ? (
        <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <circle cx="10" cy="10" r="3.5" />
          <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4" />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M16 12.5A6.5 6.5 0 0 1 7.5 4a6.5 6.5 0 1 0 8.5 8.5Z" />
        </svg>
      )}
    </button>
  )
}

export default function Shell() {
  const [paletteOpen, setPaletteOpen] = useState(false)
  const location = useLocation()
  const fullBleed = /^\/(problems\/(?!patterns)[^/]+|mock\/session)/.test(location.pathname)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={cx('flex flex-col bg-paper text-ink', fullBleed ? 'h-dvh' : 'min-h-dvh')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-raised focus:px-3 focus:py-1">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 shrink-0 border-b border-rule bg-paper/90 backdrop-blur">
        <div className={cx('mx-auto flex h-12 items-center gap-2 px-4', !fullBleed && 'max-w-6xl')}>
          <NavLink to="/" className="mr-1 rounded-md sm:mr-3" aria-label="PrepBench home">
            <Wordmark />
          </NavLink>
          <nav className="flex min-w-0 items-center gap-0.5 overflow-x-auto text-sm" aria-label="Main">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  cx(
                    'rounded-md px-2 py-1 whitespace-nowrap sm:px-2.5',
                    isActive ? 'bg-sunken font-semibold text-ink' : 'text-graphite hover:text-ink',
                  )
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden h-8 items-center gap-6 rounded-md border border-rule bg-raised px-2.5 text-sm text-faint hover:border-rule-strong sm:flex"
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
              className="grid size-8 place-items-center rounded-md text-graphite hover:bg-sunken sm:hidden"
              aria-label="Search"
            >
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <circle cx="9" cy="9" r="5.5" />
                <path d="m13 13 4 4" />
              </svg>
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="main" className={cx('flex-1', fullBleed && 'min-h-0')}>
        <Outlet />
      </main>
      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette onClose={() => setPaletteOpen(false)} />
        </Suspense>
      )}
    </div>
  )
}
