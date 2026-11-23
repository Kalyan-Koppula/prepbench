// Keyboard behaviour for the WYSIWYG editor.
//
// Code blocks behave like a code editor:
//   Tab / Shift-Tab       indent / outdent every selected line (2 spaces)
//   Enter                 new line keeping the current indentation (+1 level
//                         after an opening bracket); three Enters at the end
//                         still leave the block
//   Mod-Enter             leave the code block
//   Mod-a                 select the block's code first, then the document
// Everywhere else Tab is kept inside the editor: lists nest/un-nest, tables
// move between cells, and anything else is swallowed instead of moving focus
// out of the editor. Escape hands focus back to the page (the next Tab then
// moves on), so keyboard users are never trapped.
// Mod-s saves (when the host passes onSave) and never opens the browser's
// "Save page" dialog.
import { Extension, type Editor } from '@tiptap/core'
import { TextSelection } from '@tiptap/pm/state'

const INDENT = '  '

// The code block the selection starts in (a selection running past the
// block's end, e.g. Shift+Down on its last line, still counts).
function inCodeBlock(editor: Editor) {
  const { $from } = editor.state.selection
  return $from.parent.type.name === 'codeBlock' ? $from : null
}

// Indents (dir 1) or outdents (dir -1) every line the selection touches.
function shiftLines(editor: Editor, dir: 1 | -1): boolean {
  const $from = inCodeBlock(editor)
  if (!$from) return false
  const { state } = editor
  const { from, empty } = state.selection
  const start = $from.start()
  const to = Math.min(state.selection.to, $from.end())
  const text = $from.parent.textContent
  if (dir === 1 && empty) {
    editor.view.dispatch(state.tr.insertText(INDENT))
    return true
  }
  const relFrom = from - start
  // A selection ending at the very start of a line doesn't include that line.
  let relTo = to - start
  if (!empty && relTo > relFrom && text[relTo - 1] === '\n') relTo -= 1
  const lineStarts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') lineStarts.push(i + 1)
  const touched = lineStarts.filter((s, i) => {
    const end = i + 1 < lineStarts.length ? lineStarts[i + 1] - 1 : text.length
    return end >= relFrom && s <= relTo
  })
  const tr = state.tr
  // Back to front so earlier positions stay valid.
  for (const s of [...touched].reverse()) {
    if (dir === 1) tr.insert(start + s, state.schema.text(INDENT))
    else {
      const lead = text.slice(s).match(/^( {1,2}|\t)/)?.[0]
      if (lead) tr.delete(start + s, start + s + lead.length)
    }
  }
  if (!tr.docChanged) return true
  const mappedFrom = tr.mapping.map(from, empty ? 1 : -1)
  tr.setSelection(TextSelection.create(tr.doc, empty ? mappedFrom : Math.max(start, mappedFrom), tr.mapping.map(to)))
  editor.view.dispatch(tr)
  return true
}

function codeEnter(editor: Editor): boolean {
  const $from = inCodeBlock(editor)
  if (!$from) return false
  const before = $from.parent.textBetween(0, $from.parentOffset, '\n')
  // Let the code block's own handler leave the block on a third Enter.
  if (editor.state.selection.empty && $from.parentOffset === $from.parent.content.size && before.endsWith('\n\n')) return false
  const line = before.slice(before.lastIndexOf('\n') + 1)
  let indent = line.match(/^[ \t]*/)![0]
  if (/[{[(]\s*$/.test(line)) indent += INDENT
  const { from, to } = editor.state.selection
  editor.view.dispatch(editor.state.tr.insertText(`\n${indent}`, from, Math.min(to, $from.end())).scrollIntoView())
  return true
}

function selectCode(editor: Editor): boolean {
  const $from = inCodeBlock(editor)
  if (!$from) return false
  const start = $from.start()
  const end = $from.end()
  const { from, to } = editor.state.selection
  if (from === start && to === end) return false // already the whole block: select all
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, start, end)))
  return true
}

// Runs before the built-in code block, list and table keymaps.
export const CodeKeys = Extension.create({
  name: 'pbCodeKeys',
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      Tab: ({ editor }) => shiftLines(editor, 1),
      'Shift-Tab': ({ editor }) => shiftLines(editor, -1),
      Enter: ({ editor }) => codeEnter(editor),
      'Mod-Enter': ({ editor }) => (inCodeBlock(editor) ? editor.commands.exitCode() : false),
      'Mod-a': ({ editor }) => selectCode(editor),
    }
  },
})

export interface EditorKeysOptions {
  onSave: (() => void) | null
}

// Runs after everything else: whatever no one handled stays in the editor.
export const EditorKeys = Extension.create<EditorKeysOptions>({
  name: 'pbEditorKeys',
  priority: 1,
  addOptions() {
    return { onSave: null }
  },
  addKeyboardShortcuts() {
    return {
      Tab: () => true,
      'Shift-Tab': () => true,
      'Mod-s': () => {
        this.options.onSave?.()
        return true
      },
      Escape: ({ editor }) => {
        const host = editor.view.dom.closest<HTMLElement>('[data-pb-editor]')
        if (!host) return false
        host.focus()
        return true
      },
    }
  },
})

const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

// Toolbar tooltips, matching StarterKit's bindings.
export function shortcut(keys: string) {
  return keys.replace('Mod', mac ? '⌘' : 'Ctrl').replace('Alt', mac ? '⌥' : 'Alt').replace('Shift', mac ? '⇧' : 'Shift').replace(/-/g, mac ? '' : '+')
}
