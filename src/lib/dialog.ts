// In-app replacements for window.confirm and window.prompt. Anything can await
// confirmDialog() or promptDialog(); <DialogHost/> in the shell renders the
// request in the app's own modal. One dialog at a time: later requests wait.
import { useSyncExternalStore } from 'react'

export interface ConfirmOptions {
  title: string
  body?: string
  confirmLabel?: string
  cancelLabel?: string
  // Destructive actions get a red confirm button.
  danger?: boolean
}

export interface PromptOptions {
  title: string
  body?: string
  label?: string
  defaultValue?: string
  placeholder?: string
  confirmLabel?: string
  // Returns an error to show under the field, or nothing when the value is fine.
  validate?: (value: string) => string | undefined
  // Allow submitting an empty value (e.g. "empty to remove").
  allowEmpty?: boolean
  inputType?: 'text' | 'url'
}

export type DialogRequest =
  | { id: number; kind: 'confirm'; options: ConfirmOptions; resolve: (ok: boolean) => void }
  | { id: number; kind: 'prompt'; options: PromptOptions; resolve: (value: string | null) => void }

let queue: DialogRequest[] = []
let seq = 0
const listeners = new Set<() => void>()

function set(next: DialogRequest[]) {
  queue = next
  for (const l of listeners) l()
}

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => set([...queue, { id: ++seq, kind: 'confirm', options, resolve }]))
}

export function promptDialog(options: PromptOptions): Promise<string | null> {
  return new Promise((resolve) => set([...queue, { id: ++seq, kind: 'prompt', options, resolve }]))
}

// Called by the host when the open dialog is answered or dismissed.
export function settleDialog(id: number, value: boolean | string | null) {
  const req = queue.find((r) => r.id === id)
  if (!req) return
  set(queue.filter((r) => r.id !== id))
  if (req.kind === 'confirm') req.resolve(value === true)
  else req.resolve(typeof value === 'string' ? value : null)
}

export function useDialogRequest(): DialogRequest | undefined {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => queue[0],
    () => undefined,
  )
}
