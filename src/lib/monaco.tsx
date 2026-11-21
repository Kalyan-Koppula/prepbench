import MonacoReactEditor, { type EditorProps } from '@monaco-editor/react'
import { useEffect, useState } from 'react'

type Monaco = typeof import('monaco-editor')

let ready: Promise<Monaco> | null = null
let loaded = false

// Loads the bundled Monaco and points @monaco-editor/react at it. Must run
// before any editor mounts, or the loader falls back to its CDN copy.
export function ensureMonaco(): Promise<Monaco> {
  ready ??= import('./monacoSetup').then((m) => {
    loaded = true
    return m.monaco
  })
  return ready
}

// Drop-in for @monaco-editor/react's Editor. The server and the hydrating
// client both render the placeholder; the real editor mounts once Monaco is in.
export function Editor(props: EditorProps) {
  const [ok, setOk] = useState(loaded)
  useEffect(() => {
    if (ok) return
    let live = true
    ensureMonaco().then(() => live && setOk(true))
    return () => {
      live = false
    }
  }, [ok])
  if (ok) return <MonacoReactEditor {...props} />
  return (
    <section style={{ display: 'flex', position: 'relative', width: props.width ?? '100%', height: props.height ?? '100%' }}>
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>{props.loading ?? 'Loading…'}</div>
    </section>
  )
}

export type { EditorProps, OnMount, BeforeMount } from '@monaco-editor/react'
