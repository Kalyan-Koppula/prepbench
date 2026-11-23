// [[wikilinks]] for notes, compatible with Obsidian:
//   [[notes/graphs/Dijkstra]]          another note (the path in the repo)
//   [[dsa/two-sum|Two Sum]]            a problem or question (its note's path)
//   [[Dijkstra]] / [[Two Sum]]         also accepted: a note's name or an item's title
// Typing `[[` opens a picker. Links render as chips (custom node view);
// clicking one opens the note or item, and a link to a missing note offers to
// create it. In Markdown they stay plain `[[target|label]]` text.
import { InputRule, mergeAttributes, Node, type Editor, type Range } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer, ReactRenderer, type ReactNodeViewProps } from '@tiptap/react'
import Suggestion, { type SuggestionKeyDownProps, type SuggestionProps } from '@tiptap/suggestion'
import { forwardRef, useImperativeHandle, useState } from 'react'
import { cx } from '../components/ui'

export interface LinkTarget {
  target: string // what goes inside [[ ]]
  title: string
  kind: string // "Note", "DSA", …
}

export interface WikiLinkOptions {
  // What a target points at (null: nothing yet).
  resolve: (target: string) => LinkTarget | null
  // Picker entries for a query.
  search: (query: string) => LinkTarget[]
  // Follow a link; `exists` false means "create it".
  open: (target: string, exists: boolean) => void
}

const RE = /^\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/

function Chip({ node, extension }: ReactNodeViewProps) {
  const opts = extension.options as WikiLinkOptions
  const target = node.attrs.target as string
  const hit = opts.resolve(target)
  const label = (node.attrs.label as string | null) ?? hit?.title ?? target
  return (
    <NodeViewWrapper as="span" className="pb-wikilink">
      <a
        href="#"
        contentEditable={false}
        onClick={(e) => {
          e.preventDefault()
          opts.open(target, !!hit)
        }}
        title={hit ? `${hit.kind}: ${hit.title}` : `No note "${target}" yet: click to create it`}
        className={cx('rounded px-1 py-px font-medium no-underline', hit ? 'bg-accent-soft text-accent' : 'border border-dashed border-faint text-graphite')}
      >
        {label}
      </a>
    </NodeViewWrapper>
  )
}

interface PickerHandle {
  onKeyDown: (p: SuggestionKeyDownProps) => boolean
}

const Picker = forwardRef<PickerHandle, SuggestionProps<LinkTarget> & { query: string }>(function Picker({ items, command, query }, ref) {
  const [active, setActive] = useState(0)
  const list = [...items, ...(query.trim() && !items.some((i) => i.target.toLowerCase() === query.trim().toLowerCase()) ? [{ target: query.trim(), title: `New note "${query.trim()}"`, kind: 'Create' }] : [])]
  const pick = (i: number) => list[i] && command(list[i])
  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === 'ArrowDown') setActive((a) => (a + 1) % Math.max(list.length, 1))
      else if (event.key === 'ArrowUp') setActive((a) => (a - 1 + list.length) % Math.max(list.length, 1))
      else if (event.key === 'Enter' || event.key === 'Tab') pick(active)
      else return false
      return true
    },
  }))
  if (!list.length) return <div className="rounded-md border border-rule bg-raised px-3 py-2 text-sm text-graphite shadow-lg">Type a note or problem name</div>
  return (
    <ul role="listbox" aria-label="Link to" className="max-h-64 w-72 overflow-y-auto rounded-md border border-rule bg-raised py-1 text-sm shadow-lg">
      {list.map((t, i) => (
        <li key={`${t.kind}:${t.target}`} role="option" aria-selected={i === active}>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)} className={cx('flex w-full items-baseline gap-2 px-3 py-1 text-left', i === active ? 'bg-accent-soft' : 'hover:bg-sunken')}>
            <span className="min-w-0 flex-1 truncate">{t.title}</span>
            <span className="shrink-0 text-xs text-faint">{t.kind}</span>
          </button>
        </li>
      ))}
    </ul>
  )
})

export const WikiLink = Node.create<WikiLinkOptions>({
  name: 'wikiLink',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addOptions() {
    return { resolve: () => null, search: () => [], open: () => {} }
  },

  addAttributes() {
    return {
      target: { default: '' },
      label: { default: null },
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-wikilink]', getAttrs: (el) => ({ target: (el as HTMLElement).dataset.wikilink, label: (el as HTMLElement).dataset.label ?? null }) }]
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-wikilink': node.attrs.target, ...(node.attrs.label ? { 'data-label': node.attrs.label } : {}) }), node.attrs.label ?? node.attrs.target]
  },

  renderText({ node }) {
    return `[[${node.attrs.target}${node.attrs.label ? `|${node.attrs.label}` : ''}]]`
  },

  markdownTokenizer: {
    name: 'wikiLink',
    level: 'inline',
    start: (src: string) => src.indexOf('[['),
    tokenize: (src: string) => {
      const m = RE.exec(src)
      if (!m) return undefined
      return { type: 'wikiLink', raw: m[0], target: m[1].trim(), label: m[2]?.trim() ?? null }
    },
  },

  parseMarkdown: (token, helpers) => helpers.createNode('wikiLink', { target: token.target, label: token.label ?? null }),

  renderMarkdown: (node) => `[[${node.attrs?.target ?? ''}${node.attrs?.label ? `|${node.attrs.label}` : ''}]]`,

  addNodeView() {
    return ReactNodeViewRenderer(Chip)
  },

  // Typing a whole [[target]] or [[target|label]] by hand makes a link too.
  addInputRules() {
    return [
      // A plain rule: nodeInputRule would keep the brackets around the link.
      new InputRule({
        find: /\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]$/,
        handler: ({ state, range, match }) => {
          state.tr.replaceWith(range.from, range.to, this.type.create({ target: match[1].trim(), label: match[2]?.trim() ?? null }))
        },
      }),
    ]
  },

  addProseMirrorPlugins() {
    const options = this.options
    return [
      Suggestion<LinkTarget>({
        editor: this.editor,
        char: '[[',
        allowSpaces: true,
        startOfLine: false,
        // Closing the brackets by hand ends the picker (the input rule takes over).
        allow: ({ state, range }) => !state.doc.textBetween(range.from, range.to).slice(2).includes(']'),
        items: ({ query }) => options.search(query).slice(0, 8),
        command: ({ editor, range, props }: { editor: Editor; range: Range; props: LinkTarget }) => {
          // Swallow an auto-closed "]]" right after the cursor.
          const after = editor.state.doc.textBetween(range.to, Math.min(range.to + 2, editor.state.doc.content.size))
          const to = after === ']]' ? range.to + 2 : range.to
          const label = props.kind === 'Create' || props.title === props.target ? null : props.title
          editor
            .chain()
            .focus()
            .insertContentAt({ from: range.from, to }, [{ type: 'wikiLink', attrs: { target: props.target, label } }, { type: 'text', text: ' ' }])
            .run()
        },
        render: () => {
          let renderer: ReactRenderer<PickerHandle> | null = null
          const place = (props: SuggestionProps<LinkTarget>) => {
            const rect = props.clientRect?.()
            const el = renderer?.element as HTMLElement | undefined
            if (!rect || !el) return
            el.style.position = 'fixed'
            el.style.left = `${Math.min(rect.left, window.innerWidth - 300)}px`
            el.style.top = `${rect.bottom + 4}px`
            el.style.zIndex = '60'
          }
          return {
            onStart: (props) => {
              renderer = new ReactRenderer(Picker, { props, editor: props.editor })
              document.body.appendChild(renderer.element)
              place(props)
            },
            onUpdate: (props) => {
              renderer?.updateProps(props)
              place(props)
            },
            onKeyDown: (props) => {
              if (props.event.key === 'Escape') {
                renderer?.destroy()
                renderer?.element.remove()
                renderer = null
                return true
              }
              return renderer?.ref?.onKeyDown(props) ?? false
            },
            onExit: () => {
              renderer?.destroy()
              renderer?.element.remove()
              renderer = null
            },
          }
        },
      }),
    ]
  },
})

// Targets of every [[link]] in a Markdown string.
export function linksIn(markdown: string): string[] {
  const out: string[] = []
  for (const m of markdown.matchAll(/\[\[([^\]|\n]+)(?:\|[^\]\n]+)?\]\]/g)) out.push(m[1].trim())
  return out
}
