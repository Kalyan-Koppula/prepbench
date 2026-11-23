// One note in the WYSIWYG editor: kept in this browser as you type, saved to
// your GitHub repo only when you press Save (or ⌘S). Used by the Notes tab of
// every item and by the Notes page. Supports [[wikilinks]] to other notes and
// to problems.
import { useNavigate } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cx } from '../components/ui'
import { WikiLink } from '../editor/WikiLink'
import { createFreeNote, keyForTarget, noteHref, resolveTarget, searchTargets } from '../lib/noteLinks'
import { editNote, pullNote, saveToGitHub, useNoteSyncState, useNotesConnection } from '../lib/notesRepo'
import { useOnline } from '../lib/network'
import { toast } from '../lib/toast'
import { getNote } from './notes'

const MarkdownEditor = lazy(() => import('../editor/MarkdownEditor').then((m) => ({ default: m.MarkdownEditor })))

export function SaveButton({ noteKey }: { noteKey: string }) {
  const state = useNoteSyncState(noteKey)
  const online = useOnline()
  if (state === 'local') return <span className="text-xs text-faint">Kept in this browser</span>
  const label = { unsaved: 'Save', saving: 'Saving…', saved: 'Saved', queued: 'Saves when online', error: 'Retry save', local: '' }[state]
  const enabled = state === 'unsaved' || state === 'error'
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => void saveToGitHub(noteKey)}
      disabled={!enabled}
      title={enabled ? `Save to GitHub (${navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+'}S)` : online ? 'Everything is saved to GitHub' : 'Offline: saved in this browser'}
      className={cx(
        'h-7 rounded-md px-2.5 text-[13px] font-semibold',
        enabled ? 'bg-accent text-accent-ink hover:brightness-110' : 'text-graphite',
        state === 'error' && 'bg-fail text-paper',
        state === 'saved' && 'before:mr-1 before:content-["✓"]',
      )}
    >
      {label}
    </button>
  )
}

export function NoteEditor({
  noteKey,
  fallback,
  placeholder,
  className,
  flush,
  header,
}: {
  noteKey: string
  fallback?: string
  placeholder?: string
  className?: string
  flush?: boolean
  header?: ReactNode
}) {
  const navigate = useNavigate()
  const conn = useNotesConnection()
  const connected = !!conn?.repo && !conn.problem
  const [text, setText] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setText(getNote(noteKey) ?? fallback ?? '')
    if (connected)
      void pullNote(noteKey).then((remote) => {
        if (live && remote !== null) setText(remote)
      })
    return () => {
      live = false
    }
  }, [noteKey, connected, fallback])

  // One extension instance per note editor; options read live data on use.
  const extra = useMemo(
    () => [
      WikiLink.configure({
        resolve: resolveTarget,
        search: searchTargets,
        open: (target, exists) => {
          let key = keyForTarget(target)
          if (!exists) {
            const made = createFreeNote(target)
            if ('error' in made) {
              toast("Couldn't create that note", { tone: 'warn', detail: made.error })
              return
            }
            key = made.key
          }
          if (key) void navigate({ href: noteHref(key) })
        },
      }),
    ],
    [navigate],
  )

  if (text === null) return <div className={cx('min-h-48 rounded-md border border-rule bg-raised', className)} />
  return (
    <Suspense fallback={<div className={cx('min-h-48 rounded-md border border-rule bg-raised', className)} />}>
      <MarkdownEditor
        key={noteKey}
        value={text}
        variant="notes"
        label="Notes"
        placeholder={placeholder ?? 'Write here. Type [[ to link a note or a problem.'}
        onChange={(md) => editNote(noteKey, md)}
        onSave={() => void saveToGitHub(noteKey)}
        actions={<SaveButton noteKey={noteKey} />}
        extra={extra}
        className={className}
        flush={flush}
        header={header}
      />
    </Suspense>
  )
}
