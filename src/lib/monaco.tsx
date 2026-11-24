import MonacoReactEditor, { type EditorProps } from '@monaco-editor/react'
import { useEffect, useState } from 'react'
import { useAppearance } from './appearance'
import { useTheme } from './theme'

type Monaco = typeof import('monaco-editor')

let ready: Promise<Monaco> | null = null
let loaded = false

// Loads the bundled Monaco and points @monaco-editor/react at it. Must run
// before any editor mounts, or the loader falls back to its CDN copy.
export function ensureMonaco(): Promise<Monaco> {
  // Only effects call this, so the server never does; the SSR branch keeps
  // Monaco (several MB) out of the Worker bundle.
  ready ??= import.meta.env.SSR
    ? new Promise<never>(() => {})
    : import('./monacoSetup').then((m) => {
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

// ---------- Theme ----------
// Monaco needs hex colours, so the theme is rebuilt from the page's CSS
// tokens (which depend on the appearance settings and light/dark).

function cssToken(token: string) {
  const probe = document.createElement('span')
  probe.style.color = `var(${token})`
  probe.style.display = 'none'
  document.body.appendChild(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

let paint: CanvasRenderingContext2D | null = null
function toHex(color: string) {
  paint ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!paint) return '#000000'
  paint.clearRect(0, 0, 1, 1)
  paint.fillStyle = color
  paint.fillRect(0, 0, 1, 1)
  const [r, g, b] = paint.getImageData(0, 0, 1, 1).data
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

export function useMonacoTheme(): string {
  const appearance = useAppearance()
  const mode = useTheme()
  const [name, setName] = useState(mode === 'dark' ? 'vs-dark' : 'vs')
  useEffect(() => {
    let live = true
    void ensureMonaco().then((monaco) => {
      if (!live) return
      const c = (t: string) => toHex(cssToken(t))
      const bare = (t: string) => c(t).slice(1)
      monaco.editor.defineTheme('pb-theme', {
        base: mode === 'dark' ? 'vs-dark' : 'vs',
        inherit: true,
        rules: [
          { token: 'comment', foreground: bare('--faint'), fontStyle: 'italic' },
          { token: 'keyword', foreground: bare('--accent') },
          { token: 'string', foreground: bare('--easy') },
          { token: 'number', foreground: bare('--medium') },
        ],
        colors: {
          'editor.background': c('--raised'),
          'editor.foreground': c('--ink'),
          'editor.lineHighlightBackground': c('--sunken'),
          'editor.lineHighlightBorder': c('--sunken'),
          'editorLineNumber.foreground': c('--faint'),
          'editorLineNumber.activeForeground': c('--graphite'),
          'editor.selectionBackground': `${c('--mark')}66`,
          'editor.inactiveSelectionBackground': `${c('--mark')}33`,
          'editorCursor.foreground': c('--accent'),
          'editorIndentGuide.background1': c('--rule'),
          'editorWidget.background': c('--raised'),
          'editorWidget.border': c('--rule'),
          'scrollbarSlider.background': `${c('--rule-strong')}88`,
        },
      })
      monaco.editor.setTheme('pb-theme')
      setName('pb-theme')
    })
    return () => {
      live = false
    }
  }, [appearance, mode])
  return name
}
