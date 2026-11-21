import { Editor, type BeforeMount, type OnMount } from '../lib/monaco'
import { useEffect, useRef } from 'react'
import { useTheme } from '../lib/theme'
import { HELPER_DECLARATIONS } from './harness'
import type { Lang } from './progress'

let configured = false

// Monaco is bundled (src/lib/monacoSetup.ts); configure it once per page load.
const beforeMount: BeforeMount = (monaco) => {
  if (configured) return
  configured = true
  monaco.editor.defineTheme('pb-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '7a8396', fontStyle: 'italic' },
      { token: 'keyword', foreground: '2a44c9' },
      { token: 'string', foreground: '13795b' },
      { token: 'number', foreground: '9a5a00' },
    ],
    colors: {
      'editor.background': '#ffffff',
      'editor.lineHighlightBackground': '#f3f5f9',
      'editorLineNumber.foreground': '#b3bac8',
      'editorLineNumber.activeForeground': '#586173',
      'editor.selectionBackground': '#ffe45c88',
      'editorCursor.foreground': '#2a44c9',
      'editorIndentGuide.background1': '#eef0f4',
    },
  })
  monaco.editor.defineTheme('pb-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6f7a90', fontStyle: 'italic' },
      { token: 'keyword', foreground: '8fa2ff' },
      { token: 'string', foreground: '4cc59a' },
      { token: 'number', foreground: 'e0a245' },
    ],
    colors: {
      'editor.background': '#161c2a',
      'editor.lineHighlightBackground': '#1c2335',
      'editorLineNumber.foreground': '#3d4862',
      'editorLineNumber.activeForeground': '#a2abbd',
      'editor.selectionBackground': '#e9d44c40',
      'editorCursor.foreground': '#8fa2ff',
      'editorIndentGuide.background1': '#222a3b',
    },
  })

  // `monaco.typescript` replaced `monaco.languages.typescript`; support both.
  const tsApi = (monaco as unknown as { typescript?: typeof monaco.languages.typescript }).typescript ?? monaco.languages.typescript
  const options = {
    target: tsApi.ScriptTarget.ESNext,
    allowNonTsExtensions: true,
    // Treat every file as a module so two problems that both declare
    // `class LRUCache` don't collide in Monaco's shared global scope.
    moduleDetection: 3,
    strict: true,
    noImplicitAny: false,
    lib: ['esnext'],
  }
  for (const defaults of [tsApi.typescriptDefaults, tsApi.javascriptDefaults]) {
    defaults.setCompilerOptions({ ...defaults.getCompilerOptions(), ...options })
    defaults.addExtraLib(HELPER_DECLARATIONS, 'file:///prepbench-globals.d.ts')
  }
}

interface Props {
  path: string
  lang: Lang
  value: string
  onChange: (value: string) => void
  onRun: () => void
  onSubmit: () => void
}

export default function CodeEditor({ path, lang, value, onChange, onRun, onSubmit }: Props) {
  const theme = useTheme()
  // Monaco binds commands once at mount; keep the latest callbacks in refs.
  const run = useRef(onRun)
  const submit = useRef(onSubmit)
  useEffect(() => {
    run.current = onRun
    submit.current = onSubmit
  })

  const onMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => run.current())
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => submit.current())
  }

  return (
    <Editor
      path={path}
      language={lang === 'ts' ? 'typescript' : 'javascript'}
      value={value}
      theme={theme === 'dark' ? 'pb-dark' : 'pb-light'}
      beforeMount={beforeMount}
      onMount={onMount}
      onChange={(v) => onChange(v ?? '')}
      loading={<div className="p-4 text-sm text-graphite">Loading editor…</div>}
      options={{
        fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, Menlo, monospace",
        fontSize: 13.5,
        lineHeight: 21,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        tabSize: 2,
        padding: { top: 12, bottom: 12 },
        renderLineHighlight: 'line',
        smoothScrolling: true,
        automaticLayout: true,
        fixedOverflowWidgets: true,
        // No autocomplete: interviews don't have it.
        quickSuggestions: false,
        suggestOnTriggerCharacters: false,
        wordBasedSuggestions: 'off',
        parameterHints: { enabled: false },
        inlineSuggest: { enabled: false },
        snippetSuggestions: 'none',
        tabCompletion: 'off',
        acceptSuggestionOnEnter: 'off',
        suggest: { showWords: false, showSnippets: false },
        scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      }}
    />
  )
}
