// The note editor proper: TipTap with the [[wikilink]] extension. NoteEditor
// loads this lazily and only in the browser, so neither ends up in the Worker.
import { useMemo, type ComponentProps } from 'react'
import { MarkdownEditor } from '../editor/MarkdownEditor'
import { WikiLink } from '../editor/WikiLink'
import { resolveTarget, searchTargets } from '../lib/noteLinks'

type Props = Omit<ComponentProps<typeof MarkdownEditor>, 'extra'> & {
  // Follow a link; `exists` false means "create it".
  onOpenLink: (target: string, exists: boolean) => void
}

export function NoteMarkdown({ onOpenLink, ...props }: Props) {
  // One extension instance per note editor; options read live data on use.
  const extra = useMemo(() => [WikiLink.configure({ resolve: resolveTarget, search: searchTargets, open: onOpenLink })], [onOpenLink])
  return <MarkdownEditor {...props} extra={extra} />
}
