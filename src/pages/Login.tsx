import { useSearch } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Wordmark } from '../components/Shell'
import { useOnline } from '../lib/network'

const ERRORS: Record<string, string> = {
  denied: 'GitHub sign-in was cancelled.',
  state: 'That sign-in link expired. Try again.',
  github: "Couldn't get your profile from GitHub. Try again.",
  blocked: 'This account has been blocked by an admin.',
  config: "GitHub sign-in isn't set up on this server yet.",
}

function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4.5" fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  )
}

export default function Login() {
  const { next, error } = useSearch({ from: '/login' })
  const online = useOnline()
  // The page is prerendered without a query string, so the link target and
  // error are filled in after hydration.
  const [href, setHref] = useState('/auth/github')
  const [message, setMessage] = useState('')
  useEffect(() => {
    setHref(next ? `/auth/github?next=${encodeURIComponent(next)}` : '/auth/github')
    setMessage(error ? (ERRORS[error] ?? 'Sign-in failed. Try again.') : '')
  }, [next, error])

  return (
    <div className="graph-paper flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-rule bg-raised p-6 shadow-sm">
        <Wordmark />
        <h1 className="mt-5 text-xl font-bold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-graphite">PrepBench uses your GitHub account. It only reads your public profile: no repositories, no email.</p>
        {message && (
          <p className="mt-4 text-sm text-fail" role="alert">
            {message}
          </p>
        )}
        {!online && (
          <p className="mt-4 text-sm text-graphite" role="status">
            You're offline. Signing in needs a connection; if you've used PrepBench on this device before, open it from the app and it works offline.
          </p>
        )}
        <a
          href={href}
          aria-disabled={!online || undefined}
          onClick={(e) => !online && e.preventDefault()}
          className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-ink text-sm font-semibold text-paper hover:opacity-90 aria-disabled:opacity-50"
        >
          <GitHubMark />
          Continue with GitHub
        </a>
        <p className="mt-4 text-xs text-faint">
          New here? Signing in creates your account. An admin approves new accounts; until then you can use the free sample, and your progress stays in this browser.
        </p>
      </div>
    </div>
  )
}
