import { useId, useRef, useState } from 'react'
import { settleDialog, useDialogRequest, type DialogRequest } from '../lib/dialog'
import { Modal } from './Modal'
import { Button } from './ui'

// Renders confirmDialog() and promptDialog() requests (src/lib/dialog.ts).
// Esc, the backdrop and Cancel all answer "no" (null for a prompt).
export function DialogHost() {
  const req = useDialogRequest()
  if (!req) return null
  // Keyed so each request mounts a fresh modal (and a fresh field value).
  return req.kind === 'confirm' ? <ConfirmModal key={req.id} req={req} /> : <PromptModal key={req.id} req={req} />
}

const PANEL = 'w-[calc(100%-2rem)] max-w-md rounded-lg border border-rule bg-raised p-5 text-ink shadow-xl'

function ConfirmModal({ req }: { req: Extract<DialogRequest, { kind: 'confirm' }> }) {
  const { title, body, confirmLabel = 'OK', cancelLabel = 'Cancel', danger } = req.options
  const titleId = useId()
  const answer = useRef(false)
  return (
    <Modal onClose={() => settleDialog(req.id, answer.current)} labelledBy={titleId} className={PANEL}>
      <form
        method="dialog"
        onSubmit={() => {
          answer.current = true
        }}
      >
        <h2 id={titleId} className="font-bold tracking-tight">
          {title}
        </h2>
        {body && <p className="mt-2 text-sm text-graphite">{body}</p>}
        <div className="mt-5 flex justify-end gap-2">
          {/* Destructive: focus starts on Cancel, so a stray Enter doesn't delete. */}
          <Button onClick={(e) => closeDialog(e.currentTarget)} data-autofocus={danger || undefined}>
            {cancelLabel}
          </Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} data-autofocus={!danger || undefined}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function PromptModal({ req }: { req: Extract<DialogRequest, { kind: 'prompt' }> }) {
  const { title, body, label, defaultValue = '', placeholder, confirmLabel = 'OK', validate, allowEmpty, inputType = 'text' } = req.options
  const titleId = useId()
  const fieldId = useId()
  const [value, setValue] = useState(defaultValue)
  const [error, setError] = useState<string>()
  const answer = useRef<string | null>(null)
  return (
    <Modal onClose={() => settleDialog(req.id, answer.current)} labelledBy={titleId} className={PANEL}>
      <form
        method="dialog"
        noValidate
        onSubmit={(e) => {
          const problem = !allowEmpty && !value.trim() ? 'Enter a value.' : validate?.(value)
          if (problem) {
            e.preventDefault()
            setError(problem)
            return
          }
          answer.current = value
        }}
      >
        <h2 id={titleId} className="font-bold tracking-tight">
          {title}
        </h2>
        {body && <p className="mt-2 text-sm text-graphite">{body}</p>}
        <label htmlFor={fieldId} className={label ? 'mt-4 block text-sm text-graphite' : 'sr-only'}>
          {label ?? title}
        </label>
        <input
          id={fieldId}
          type={inputType}
          data-autofocus
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            setValue(e.target.value)
            setError(undefined)
          }}
          onFocus={(e) => e.currentTarget.select()}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-err` : undefined}
          className="mt-1 h-9 w-full rounded-md border border-rule bg-paper px-2 text-sm aria-invalid:border-fail"
        />
        {error && (
          <p id={`${fieldId}-err`} className="mt-1 text-xs text-fail" role="alert">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={(e) => closeDialog(e.currentTarget)}>Cancel</Button>
          <Button type="submit" variant="primary">
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

// Cancel closes the <dialog> without submitting, so the answer stays "no".
function closeDialog(el: HTMLElement) {
  el.closest('dialog')?.close()
}
