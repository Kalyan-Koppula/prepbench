import { useClientValue } from './useClientValue'

// App-wide shortcuts are Alt+Shift+letter so they work inside the code editor
// without colliding with typing, Monaco, or the browser. Matching uses
// `e.code` because Option+Shift+letter types a symbol on macOS.
export const SHORTCUTS = {
  next: { code: 'KeyN', key: 'N', label: 'Next item in the current list' },
  prev: { code: 'KeyP', key: 'P', label: 'Previous item' },
  unsolved: { code: 'KeyU', key: 'U', label: 'Next unsolved item' },
} as const
export type ShortcutId = keyof typeof SHORTCUTS

export const isCombo = (e: KeyboardEvent, id: ShortcutId) => e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && e.code === SHORTCUTS[id].code

const detectMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

// Key caps for display: ⌥ ⇧ N on a Mac, Alt Shift N elsewhere. The server
// renders the Mac form; the client corrects it after hydration.
export function useComboKeys(id: ShortcutId): string[] {
  const mac = useClientValue(detectMac, true)
  return mac ? ['⌥', '⇧', SHORTCUTS[id].key] : ['Alt', 'Shift', SHORTCUTS[id].key]
}

export function useComboText(id: ShortcutId): string {
  const keys = useComboKeys(id)
  return keys[0] === '⌥' ? keys.join('') : keys.join('+')
}
