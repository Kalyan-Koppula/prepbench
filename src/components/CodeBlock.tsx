import Editor from '@monaco-editor/react'

interface CodeBlockProps {
  code: string
  language: 'jsx' | 'javascript' | 'html'
}

const LINE_HEIGHT = 21
const VERTICAL_PADDING = 28

// Monaco has no registered "jsx" language id — it tokenizes JSX tags fine
// under "javascript", but an unknown id silently renders as plain text.
const MONACO_LANGUAGE: Record<CodeBlockProps['language'], string> = {
  jsx: 'javascript',
  javascript: 'javascript',
  html: 'html',
}

export default function CodeBlock({ code, language }: CodeBlockProps) {
  const lines = code.split('\n').length
  const height = Math.min(lines * LINE_HEIGHT + VERTICAL_PADDING, 420)

  return (
    <div className="overflow-hidden rounded-md border border-neutral-200 dark:border-neutral-800">
      <Editor
        height={height}
        language={MONACO_LANGUAGE[language]}
        value={code}
        theme="vs-dark"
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
