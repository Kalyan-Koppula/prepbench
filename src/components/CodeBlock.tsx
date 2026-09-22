import Editor from '@monaco-editor/react'

interface CodeBlockProps {
  code: string
  language: 'jsx' | 'javascript' | 'html'
}

const LINE_HEIGHT = 19
const PADDING = 16

export default function CodeBlock({ code, language }: CodeBlockProps) {
  const lines = code.split('\n').length
  const height = Math.min(lines * LINE_HEIGHT + PADDING, 400)

  return (
    <div className="overflow-hidden rounded-md border border-neutral-200 dark:border-neutral-800">
      <Editor
        height={height}
        language={language}
        value={code}
        theme="vs-dark"
        options={{
          readOnly: true,
          domReadOnly: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          lineNumbers: 'off',
          folding: false,
          wordWrap: 'on',
          renderLineHighlight: 'none',
          overviewRulerLanes: 0,
          scrollbar: { alwaysConsumeMouseWheel: false },
        }}
      />
    </div>
  )
}
