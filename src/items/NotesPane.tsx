import { useEffect, useRef, useState } from 'react'
import { getNote, saveNote } from './notes'

export function NotesPane({ itemKey, prompt = 'Say it before you code. Write the idea in one sentence, the complexity, and the edge cases you will test.' }: { itemKey: string; prompt?: string }) {
  const [text, setText] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => setText(getNote(itemKey) ?? ''), [itemKey])
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <div className="flex h-full flex-col">
      <label htmlFor={`notes-${itemKey}`} className="text-sm text-graphite">
        {prompt}
      </label>
      <textarea
        id={`notes-${itemKey}`}
        value={text}
        onChange={(e) => {
          const v = e.target.value
          setText(v)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => saveNote(itemKey, v), 400)
        }}
        placeholder={'Idea: …\nComplexity: …\nEdge cases: …'}
        className="mt-3 min-h-64 flex-1 resize-none rounded-md border border-rule bg-raised p-3 font-mono text-[13px] leading-relaxed outline-none focus:border-accent"
      />
    </div>
  )
}
