// WYSIWYG Markdown editor (TipTap), shared by the admin content editor and
// user notes. Content goes in and comes out as GitHub-flavoured Markdown, the
// same format the content pipeline and the notes repo store. It renders with
// the site's `.prose` styles so what you edit looks like what ships.
//
// Custom node views: code blocks (language picker, highlighting, copy), quiz
// decks' `##` headings as numbered question cards, and (notes) [[wikilinks]].
// Keyboard behaviour lives in ./keys.ts.
import type { AnyExtension } from '@tiptap/core'
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight'
import { TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { common, createLowlight } from 'lowlight'
import { useEffect, useRef, type ReactNode } from 'react'
import { cx } from '../components/ui'
import { CodeBlockView } from './CodeBlockView'
import { CodeKeys, EditorKeys, shortcut } from './keys'
import { QuizHeading } from './QuizHeading'
import { promptDialog } from '../lib/dialog'

const lowlight = createLowlight(common)

export type EditorVariant = 'content' | 'quiz' | 'notes'

interface Props {
  value: string
  onChange: (markdown: string) => void
  variant?: EditorVariant
  placeholder?: string
  className?: string
  label?: string
  // Mod-s inside the editor.
  onSave?: () => void
  // Shown at the right end of the sticky toolbar (e.g. a Save button).
  actions?: ReactNode
  // Extra TipTap extensions (notes add [[wikilinks]]).
  extra?: AnyExtension[]
  // Full-pane document layout (Notes page): no box, fills its parent's
  // height, readable line length, scrolls inside.
  flush?: boolean
  // Rendered above the text inside the scrolling document (e.g. a title).
  header?: ReactNode
}

function extensions(variant: EditorVariant, placeholder: string | undefined, onSave: () => void, extra: AnyExtension[]) {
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
    CodeKeys,
    EditorKeys.configure({ onSave }),
    ...extra,
    Markdown.configure({ markedOptions: { gfm: true } }),
  ]
}

function Toolbar({ editor, variant, actions, flush }: { editor: Editor; variant: EditorVariant; actions?: ReactNode; flush?: boolean }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      codeBlock: e.isActive('codeBlock'),
      link: e.isActive('link'),
      table: e.isActive('table'),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  })
  const c = () => editor.chain().focus()
  const btn = (label: string, active: boolean, run: () => void, title: string, keys?: string, disabled = false) => (
    <button
      key={title}
      type="button"
      title={keys ? `${title} (${shortcut(keys)})` : title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      // Keep the editor's selection when clicking a button.
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
      className={cx('h-7 min-w-7 rounded px-1.5 text-[13px] disabled:opacity-40', active ? 'bg-accent-soft font-semibold text-accent' : 'text-graphite hover:bg-sunken hover:text-ink')}
    >
      {label}
    </button>
  )
  const link = async () => {
    const prev = editor.getAttributes('link').href as string | undefined
    const href = await promptDialog({
      title: prev ? 'Edit link' : 'Add link',
      label: 'URL (leave empty to remove the link)',
      defaultValue: prev ?? 'https://',
      inputType: 'url',
      allowEmpty: true,
      confirmLabel: 'Save',
    })
    if (href === null) return
    if (!href) c().unsetLink().run()
    else c().extendMarkRange('link').setLink({ href }).run()
  }
  const sep = (k: string) => <span key={k} className="mx-1 h-4 w-px bg-rule" aria-hidden />
  return (
    <div className={cx('sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-rule px-2 py-1 backdrop-blur', flush ? 'bg-paper/95' : 'bg-raised/95')} role="toolbar" aria-label="Formatting">
      {btn('↶', false, () => c().undo().run(), 'Undo', 'Mod-z', !s.undo)}
      {btn('↷', false, () => c().redo().run(), 'Redo', 'Mod-Shift-z', !s.redo)}
      {sep('s0')}
      {btn('B', s.bold, () => c().toggleBold().run(), 'Bold', 'Mod-b')}
      {btn('I', s.italic, () => c().toggleItalic().run(), 'Italic', 'Mod-i')}
      {btn('S', s.strike, () => c().toggleStrike().run(), 'Strikethrough', 'Mod-Shift-s')}
      {btn('`', s.code, () => c().toggleCode().run(), 'Inline code', 'Mod-e')}
      {btn('🔗', s.link, link, 'Link')}
      {sep('s1')}
      {variant === 'quiz'
        ? btn('+ Card', false, () => c().insertContent([{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'New question?' }] }, { type: 'paragraph', content: [{ type: 'text', text: 'Answer.' }] }]).run(), 'New question card')
        : [btn('H2', s.h2, () => c().toggleHeading({ level: 2 }).run(), 'Heading', 'Mod-Alt-2'), btn('H3', s.h3, () => c().toggleHeading({ level: 3 }).run(), 'Subheading', 'Mod-Alt-3')]}
      {btn('•', s.bullet, () => c().toggleBulletList().run(), 'Bulleted list', 'Mod-Shift-8')}
      {btn('1.', s.ordered, () => c().toggleOrderedList().run(), 'Numbered list', 'Mod-Shift-7')}
      {btn('❝', s.quote, () => c().toggleBlockquote().run(), 'Quote', 'Mod-Shift-b')}
      {btn('{ }', s.codeBlock, () => c().toggleCodeBlock().run(), 'Code block', 'Mod-Alt-c')}
      {s.table
        ? [
            btn('+Row', false, () => c().addRowAfter().run(), 'Add row'),
            btn('+Col', false, () => c().addColumnAfter().run(), 'Add column'),
            btn('−Row', false, () => c().deleteRow().run(), 'Delete row'),
            btn('−Col', false, () => c().deleteColumn().run(), 'Delete column'),
            btn('✕ Table', false, () => c().deleteTable().run(), 'Delete table'),
          ]
        : btn('Table', false, () => c().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(), 'Insert table')}
      {actions && <div className="ml-auto flex items-center gap-2 pl-2">{actions}</div>}
    </div>
  )
}

export function MarkdownEditor({ value, onChange, variant = 'content', placeholder, className, label, onSave, actions, extra = [], flush = false, header }: Props) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onSaveRef = useRef(onSave)
  onSaveRef.current = onSave
  // The last markdown this editor emitted, so an echo of our own change
  // coming back through `value` doesn't reset the cursor.
  const emitted = useRef(value)

  const editor = useEditor(
    {
      extensions: extensions(variant, placeholder, () => onSaveRef.current?.(), extra),
      content: value,
      contentType: 'markdown',
      immediatelyRender: false,
      editorProps: {
        attributes: {
          class: cx('prose pb-editor outline-none', flush ? 'pb-editor-doc min-h-[40vh]' : 'min-h-64 px-5 py-4', variant === 'quiz' && 'pb-quiz'),
          ...(label ? { 'aria-label': label } : {}),
          'aria-multiline': 'true',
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

  if (flush) {
    return (
      <div data-pb-editor tabIndex={-1} className={cx('flex h-full min-h-0 flex-col bg-paper outline-none', className)}>
        {editor && <Toolbar editor={editor} variant={variant} actions={actions} flush />}
        <div
          className="min-h-0 flex-1 cursor-text overflow-y-auto"
          // Clicking the empty space below the text puts the cursor at the end.
          onMouseDown={(e) => {
            if (editor && !(e.target as HTMLElement).closest('.ProseMirror, a, button, input')) {
              e.preventDefault()
              editor.commands.focus('end')
            }
          }}
        >
          <div className="mx-auto w-full max-w-[46rem] px-5 pt-8 pb-[45vh] sm:px-8 sm:pt-10">
            {header}
            <EditorContent editor={editor} />
          </div>
        </div>
      </div>
    )
  }

  // overflow-clip, not overflow-hidden: hidden would make this box its own
  // scroll container and the sticky toolbar would scroll away with the page.
  // tabIndex -1: Escape in the editor parks focus here so Tab moves on.
  return (
    <div data-pb-editor tabIndex={-1} className={cx('flex flex-col overflow-clip rounded-md border border-rule bg-raised outline-none focus-visible:ring-2 focus-visible:ring-accent', className)}>
      {editor && <Toolbar editor={editor} variant={variant} actions={actions} />}
      <EditorContent editor={editor} className="min-h-0 flex-1 overflow-y-auto" />
    </div>
  )
}
