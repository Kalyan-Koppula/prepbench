import { Editor, useMonacoTheme, type BeforeMount, type OnMount } from '../lib/monaco'
import { useEffect, useRef } from 'react'
import { HELPER_DECLARATIONS } from './harness'
import type { Lang } from './progress'

let configured = false

// Monaco is bundled (src/lib/monacoSetup.ts); configure it once per page load.
const beforeMount: BeforeMount = (monaco) => {
  if (configured) return
  configured = true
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
    jsx: tsApi.JsxEmit.Preserve, // machine-coding React answers are JSX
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
  language?: string // overrides `lang`, e.g. 'html' for vanilla UI answers
}

export default function CodeEditor({ path, lang, value, onChange, onRun, onSubmit, language }: Props) {
  const theme = useMonacoTheme()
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
      language={language ?? (lang === 'ts' ? 'typescript' : 'javascript')}
      value={value}
      theme={theme}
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
