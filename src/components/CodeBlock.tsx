import { Editor, useMonacoTheme, type OnMount } from '../lib/monaco'
import { useRef, useState } from 'react'
import type { editor as MonacoEditorNS } from 'monaco-editor'

interface CodeBlockProps {
  code: string
  language: 'jsx' | 'javascript' | 'html'
}

const LINE_HEIGHT = 21
const MAX_HEIGHT = 420

// Monaco has no registered "jsx" language id — it tokenizes JSX tags fine
// under "javascript", but an unknown id silently renders as plain text.
const MONACO_LANGUAGE: Record<CodeBlockProps['language'], string> = {
  jsx: 'javascript',
  javascript: 'javascript',
  html: 'html',
}

export default function CodeBlock({ code, language }: CodeBlockProps) {
  const [height, setHeight] = useState(LINE_HEIGHT * code.split('\n').length + 28)
  const editorRef = useRef<MonacoEditorNS.IStandaloneCodeEditor | null>(null)
  const monacoTheme = useMonacoTheme()

  function syncHeight() {
    const editor = editorRef.current
    if (!editor) return
    // getContentHeight() reflects the editor's actual rendered line count —
    // including extra visual lines from word-wrap — unlike a raw "\n" count.
    setHeight(Math.min(editor.getContentHeight(), MAX_HEIGHT))
  }

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor
    syncHeight()
    editor.onDidContentSizeChange(syncHeight)
  }

  return (
    <div className="overflow-hidden rounded-md border border-rule">
      <Editor
        height={height}
        language={MONACO_LANGUAGE[language]}
        value={code}
        theme={monacoTheme}
        onMount={handleMount}
        options={{
          readOnly: true,
          domReadOnly: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          lineHeight: LINE_HEIGHT,
          lineNumbers: 'off',
          folding: false,
          wordWrap: 'on',
          renderLineHighlight: 'none',
          overviewRulerLanes: 0,
          scrollbar: { alwaysConsumeMouseWheel: false },
          padding: { top: 14, bottom: 14 },
          lineDecorationsWidth: 16,
          lineNumbersMinChars: 0,
          glyphMargin: false,
        }}
      />
    </div>
  )
}
