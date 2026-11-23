import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react'
import { useState } from 'react'

// Fence languages the content guide allows (plus a few the notes may use).
const LANGUAGES = ['ts', 'js', 'tsx', 'jsx', 'html', 'css', 'json', 'bash', 'text', 'java', 'xml', 'properties', 'yaml', 'sql', 'python']

function View({ node, updateAttributes, editor }: ReactNodeViewProps) {
  const language = (node.attrs.language as string | null) ?? ''
  const [copied, setCopied] = useState(false)
  return (
    <NodeViewWrapper className="pb-codeblock not-prose relative my-4 overflow-hidden rounded-md border border-rule bg-sunken">
      <div contentEditable={false} className="flex items-center gap-2 border-b border-rule px-2 py-1 text-xs text-graphite select-none">
        <select
          aria-label="Code language"
          value={LANGUAGES.includes(language) || !language ? language : '__other'}
          disabled={!editor.isEditable}
          onChange={(e) => updateAttributes({ language: e.target.value || null })}
          className="rounded border border-rule bg-raised px-1 py-0.5 font-mono"
        >
          <option value="">no language</option>
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
          {language && !LANGUAGES.includes(language) && <option value="__other">{language}</option>}
        </select>
        <button
          type="button"
          className="ml-auto rounded px-1.5 py-0.5 hover:bg-raised hover:text-ink"
          onClick={() => {
            void navigator.clipboard?.writeText(node.textContent).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1200)
            })
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="m-0 overflow-x-auto bg-transparent p-3 font-mono text-[13px] leading-relaxed">
        <NodeViewContent<'code'> as="code" className={language ? `language-${language}` : undefined} />
      </pre>
    </NodeViewWrapper>
  )
}

export const CodeBlockView = ReactNodeViewRenderer(View)
