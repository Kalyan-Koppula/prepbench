import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useOnline } from '../lib/network'
import { NEW_REPO_URL, notesConnectUrl, notePath, useNotesConnection } from '../lib/notesRepo'
import { useSession } from '../lib/session'
import { NoteEditor } from './NoteEditor'

// Goes to the connect flow with the current page as the return address
// (worked out on click, so server and client render the same markup).
export function ConnectLink({ mode, className, children }: { mode: 'install' | 'authorize'; className?: string; children: ReactNode }) {
  const online = useOnline()
  return (
    <a
      href={`/auth/notes/start?mode=${mode}`}
      aria-disabled={!online || undefined}
      onClick={(e) => {
        e.preventDefault()
        if (online) location.href = notesConnectUrl(mode)
      }}
      className={className}
    >
      {children}
    </a>
  )
}

export function ConnectSteps({ compact = false }: { compact?: boolean }) {
  const { approved } = useSession()
  if (!approved) {
    return (
      <div className="rounded-md border border-dashed border-rule bg-sunken p-3 text-[13px] text-graphite">
        Notes are kept in this browser for now. Once an admin approves your account you can save them to your own GitHub repo.
      </div>
    )
  }
  return (
    <div className="rounded-md border border-rule bg-raised p-3 text-[13px]">
      <p className="font-semibold text-ink">Save your notes to your own GitHub</p>
      {!compact && <p className="mt-1 text-graphite">PrepBench never stores your notes. They go to a repo in your GitHub account, one Markdown file per note, written straight from your browser when you press Save.</p>}
      <ol className="mt-2 space-y-1.5">
        <li className="flex items-start gap-2">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">1</span>
          <span>
            <a href={NEW_REPO_URL} target="_blank" rel="noreferrer" className="font-semibold text-accent underline underline-offset-2">
              Create your notes repo
            </a>{' '}
            (pre-filled; press <b>Create repository</b>).
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">2</span>
          <span>
            <ConnectLink mode="install" className="font-semibold text-accent underline underline-offset-2 aria-disabled:opacity-50">
              Give PrepBench access to it
            </ConnectLink>{' '}
            (pick <b>Only select repositories</b>).
          </span>
        </li>
      </ol>
      <p className="mt-2 text-xs text-faint">
        Set up already?{' '}
        <ConnectLink mode="authorize" className="underline underline-offset-2">
          Reconnect
        </ConnectLink>
        . Until then, notes stay in this browser.
      </p>
    </div>
  )
}

export function NotesPane({
  itemKey,
  prompt = 'Say it before you code. Write the idea in one sentence, the complexity, and the edge cases you will test.',
  fallback,
}: {
  itemKey: string
  prompt?: string
  // Older notes kept elsewhere (DSA records), shown until the first edit.
  fallback?: string
}) {
  const conn = useNotesConnection()
  const connected = !!conn?.repo && !conn.problem
  return (
    <div className="flex h-full flex-col gap-3">
      <p className="text-sm text-graphite">{prompt}</p>
      {!connected && !conn?.problem && <ConnectSteps compact />}
      {conn?.problem && (
        <div className="rounded-md border border-fail/40 bg-sunken p-3 text-[13px]" role="alert">
          {conn.problem}{' '}
          <ConnectLink mode="authorize" className="font-semibold text-accent underline underline-offset-2">
            Reconnect
          </ConnectLink>
        </div>
      )}
      <NoteEditor noteKey={itemKey} fallback={fallback} placeholder="Idea: … · Time: O(…) Space: O(…) · Edge cases: … · Type [[ to link a note" className="min-h-64 flex-1" />
      <p className="flex items-center gap-2 text-xs text-faint">
        <Link to="/notes" search={{ n: itemKey }} className="hover:text-accent">
          All notes
        </Link>
        {connected && conn && (
          <a href={`https://github.com/${conn.owner}/${conn.repo}/blob/main/${notePath(itemKey)}`} target="_blank" rel="noreferrer" className="ml-auto hover:text-accent">
            {conn.owner}/{conn.repo}
          </a>
        )}
      </p>
    </div>
  )
}
