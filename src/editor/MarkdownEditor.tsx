// WYSIWYG Markdown editor (TipTap), shared by the admin content editor and
// user notes. Content goes in and comes out as GitHub-flavoured Markdown, the
// same format the content pipeline and the notes repo store. It renders with
// the site's `.prose` styles so what you edit looks like what ships.
//
// Custom node views: code blocks (language picker, highlighting, copy) and,
// for quiz decks, `##` headings shown as numbered question cards.
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight'
import { TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { common, createLowlight } from 'lowlight'
import { useEffect, useRef } from 'react'
import { cx } from '../components/ui'
import { CodeBlockView } from './CodeBlockView'
import { QuizHeading } from './QuizHeading'

const lowlight = createLowlight(common)

export type EditorVariant = 'content' | 'quiz' | 'notes'

interface Props {
  value: string
  onChange: (markdown: string) => void
  variant?: EditorVariant
  placeholder?: string
  className?: string
  label?: string
}

function extensions(variant: EditorVariant, placeholder?: string) {
  return [
    StarterKit.configure({
      codeBlock: false,
      heading: variant === 'quiz' ? false : { levels: [1, 2, 3, 4] },
      link: { openOnClick: false, autolink: true },
    }),
    ...(variant === 'quiz' ? [QuizHeading] : []),
    CodeBlockLowlight.extend({ addNodeView: () => CodeBlockView }).configure({ lowlight, defaultLanguage: null }),
    TableKit.configure({ table: { resizable: false } }),
    Placeholder.configure({ placeholder: placeholder ?? '' }),
    Markdown.configure({ markedOptions: { gfm: true } }),
  ]
}

function Toolbar({ editor, variant }: { editor: Editor; variant: EditorVariant }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      code: e.isActive('code'),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      codeBlock: e.isActive('codeBlock'),
      link: e.isActive('link'),
      table: e.isActive('table'),
    }),
  })
  const c = () => editor.chain().focus()
  const btn = (label: string, active: boolean, run: () => void, title = label) => (
    <button
      key={title}
      type="button"
      title={title}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
      className={cx('h-7 min-w-7 rounded px-1.5 text-[13px]', active ? 'bg-accent-soft font-semibold text-accent' : 'text-graphite hover:bg-sunken hover:text-ink')}
    >
      {label}
    </button>
  )
  const link = () => {
    const prev = editor.getAttributes('link').href as string | undefined
    const href = prompt('Link URL (empty to remove):', prev ?? 'https://')
    if (href === null) return
    if (!href) c().unsetLink().run()
    else c().extendMarkRange('link').setLink({ href }).run()
  }
  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-rule bg-raised/95 px-2 py-1 backdrop-blur" role="toolbar" aria-label="Formatting">
      {btn('B', s.bold, () => c().toggleBold().run(), 'Bold')}
      {btn('I', s.italic, () => c().toggleItalic().run(), 'Italic')}
      {btn('`', s.code, () => c().toggleCode().run(), 'Inline code')}
      {btn('🔗', s.link, link, 'Link')}
      <span className="mx-1 h-4 w-px bg-rule" />
      {variant === 'quiz'
        ? btn('+ Card', false, () => c().insertContent([{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'New question?' }] }, { type: 'paragraph', content: [{ type: 'text', text: 'Answer.' }] }]).run(), 'New question card')
        : [btn('H2', s.h2, () => c().toggleHeading({ level: 2 }).run(), 'Heading'), btn('H3', s.h3, () => c().toggleHeading({ level: 3 }).run(), 'Subheading')]}
      {btn('•', s.bullet, () => c().toggleBulletList().run(), 'Bulleted list')}
      {btn('1.', s.ordered, () => c().toggleOrderedList().run(), 'Numbered list')}
      {btn('❝', s.quote, () => c().toggleBlockquote().run(), 'Quote')}
      {btn('{ }', s.codeBlock, () => c().toggleCodeBlock().run(), 'Code block')}
      {s.table
        ? [
            btn('+Row', false, () => c().addRowAfter().run(), 'Add row'),
            btn('+Col', false, () => c().addColumnAfter().run(), 'Add column'),
            btn('−Row', false, () => c().deleteRow().run(), 'Delete row'),
            btn('−Col', false, () => c().deleteColumn().run(), 'Delete column'),
            btn('✕ Table', false, () => c().deleteTable().run(), 'Delete table'),
          ]
        : btn('Table', false, () => c().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(), 'Insert table')}
    </div>
  )
}

export function MarkdownEditor({ value, onChange, variant = 'content', placeholder, className, label }: Props) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  // The last markdown this editor emitted, so an echo of our own change
  // coming back through `value` doesn't reset the cursor.
  const emitted = useRef(value)

  const editor = useEditor(
    {
      extensions: extensions(variant, placeholder),
      content: value,
      contentType: 'markdown',
      immediatelyRender: false,
      editorProps: {
        attributes: {
          class: cx('prose pb-editor min-h-64 px-5 py-4 outline-none', variant === 'quiz' && 'pb-quiz'),
          ...(label ? { 'aria-label': label } : {}),
        },
      },
      onUpdate: ({ editor: e }) => {
        const md = e.getMarkdown()
        emitted.current = md
        onChangeRef.current(md)
      },
    },
    [variant],
  )

  useEffect(() => {
    if (!editor || value === emitted.current) return
    emitted.current = value
    editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false })
  }, [editor, value])

  // overflow-clip, not overflow-hidden: hidden would make this box its own
  // scroll container and the sticky toolbar would scroll away with the page.
  return (
    <div className={cx('flex flex-col overflow-clip rounded-md border border-rule bg-raised', className)}>
      {editor && <Toolbar editor={editor} variant={variant} />}
      <EditorContent editor={editor} className="min-h-0 flex-1 overflow-y-auto" />
    </div>
  )
}
