import Heading from '@tiptap/extension-heading'
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react'

// Quiz decks: every `## heading` is a card's question and the content below it
// is the answer. Shown as a numbered card header instead of a plain heading.
function View({ node, getPos, editor }: ReactNodeViewProps) {
  if (node.attrs.level !== 2) {
    return (
      <NodeViewWrapper>
        <NodeViewContent<'h3'> as="h3" />
      </NodeViewWrapper>
    )
  }
  let n = 0
  const pos = typeof getPos === 'function' ? getPos() : undefined
  editor.state.doc.descendants((child, p) => {
    if (pos !== undefined && p <= pos && child.type.name === 'heading' && child.attrs.level === 2) n++
    return false
  })
  return (
    <NodeViewWrapper className="pb-quiz-card mt-8 mb-2 border-t-2 border-accent pt-2 first:mt-0">
      <div contentEditable={false} className="text-[11px] font-semibold tracking-wide text-accent uppercase select-none">
        Card {n} · question
      </div>
      <NodeViewContent<'h2'> as="h2" className="!mt-1" />
      <div contentEditable={false} className="text-[11px] font-semibold tracking-wide text-faint uppercase select-none">
        Answer
      </div>
    </NodeViewWrapper>
  )
}

export const QuizHeading = Heading.extend({
  addNodeView: () => ReactNodeViewRenderer(View),
}).configure({ levels: [2, 3] })
