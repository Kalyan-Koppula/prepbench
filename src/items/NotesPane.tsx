import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useOnline } from '../lib/network'
import { NEW_REPO_URL, notesConnectUrl, notePath, pullNote, saveNote, useNoteSyncState, useNotesConnection } from '../lib/notesRepo'
import { useSession } from '../lib/session'
import { getNote } from './notes'

const MarkdownEditor = lazy(() => import('../editor/MarkdownEditor').then((m) => ({ default: m.MarkdownEditor })))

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

const STATUS: Record<string, string> = {
  local: 'Saved in this browser',
  saving: 'Saving to GitHub…',
  saved: 'Saved to GitHub',
  offline: 'Offline: saves to GitHub when you reconnect',
  error: "Couldn't save to GitHub; it retries on your next edit",
}

function Setup() {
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
      <p className="mt-1 text-graphite">PrepBench never stores your notes. They go to a repo in your GitHub account, one Markdown file per item, written straight from your browser.</p>
      <ol className="mt-3 space-y-2">
        <li className="flex items-start gap-2">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">1</span>
          <span>
            <a href={NEW_REPO_URL} target="_blank" rel="noreferrer" className="font-semibold text-accent underline underline-offset-2">
              Create your notes repo
            </a>{' '}
            on GitHub. It's pre-filled (private, with a README); just press <b>Create repository</b>.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">2</span>
          <span>
            <ConnectLink mode="install" className="font-semibold text-accent underline underline-offset-2 aria-disabled:opacity-50">
              Give PrepBench access to that repo
            </ConnectLink>
            . Choose <b>Only select repositories</b> and pick it; PrepBench can't see your other repos.
          </span>
        </li>
      </ol>
      <p className="mt-3 text-xs text-faint">
        Already set up on another device?{' '}
        <ConnectLink mode="authorize" className="underline underline-offset-2">
          Reconnect
        </ConnectLink>
        . Until then, notes are kept in this browser and uploaded when you connect.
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
  const state = useNoteSyncState(itemKey)
  const [text, setText] = useState<string | null>(null)
  const connected = !!conn && !conn.problem && !!conn.repo

  useEffect(() => {
    let live = true
    setText(getNote(itemKey) ?? fallback ?? '')
    if (connected)
      void pullNote(itemKey).then((remote) => {
        if (live && remote !== null) setText(remote)
      })
    return () => {
      live = false
    }
  }, [itemKey, connected, fallback])

  return (
    <div className="flex h-full flex-col gap-3">
      <p className="text-sm text-graphite">{prompt}</p>
      {!connected && <Setup />}
      {conn?.problem && (
        <div className="rounded-md border border-fail/40 bg-sunken p-3 text-[13px]" role="alert">
          {conn.problem}{' '}
          <ConnectLink mode="authorize" className="font-semibold text-accent underline underline-offset-2">
            Reconnect
          </ConnectLink>
        </div>
      )}
      {text !== null && (
        <Suspense fallback={<div className="min-h-48 rounded-md border border-rule bg-raised" />}>
          <MarkdownEditor
            key={itemKey}
            value={text}
            variant="notes"
            label="Notes"
            placeholder="Idea: … · Time: O(…) Space: O(…) · Edge cases: …"
            onChange={(md) => saveNote(itemKey, md)}
            className="min-h-64 flex-1"
          />
        </Suspense>
      )}
      <p className="flex items-center gap-1.5 text-xs text-faint" role="status">
        <span className={state === 'error' ? 'text-fail' : undefined}>{connected ? STATUS[state] : STATUS.local}</span>
        {connected && conn && (
          <a href={`https://github.com/${conn.owner}/${conn.repo}/blob/main/${notePath(itemKey)}`} target="_blank" rel="noreferrer" className="ml-auto hover:text-accent">
            {conn.owner}/{conn.repo}
          </a>
        )}
      </p>
    </div>
  )
}
