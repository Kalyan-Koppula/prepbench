// Appearance settings: a preset to start from, then accent, highlighter,
// paper, corner radius, typeface and motion, each changeable on its own.
// Stored per device in localStorage and applied as data-* attributes on
// <html> (src/index.css turns those into the colour, radius and font
// tokens). APPEARANCE_SCRIPT applies them before first paint. Light/dark is
// separate: src/lib/theme.ts.
import { useSyncExternalStore } from 'react'

export type Accent = 'indigo' | 'blue' | 'sky' | 'teal' | 'green' | 'lime' | 'amber' | 'orange' | 'red' | 'pink' | 'violet' | 'graphite'
export type Mark = 'yellow' | 'pink' | 'green' | 'cyan' | 'orange'
export type Paper = 'cool' | 'neutral' | 'warm' | 'sage' | 'blush'
export type Radius = '0' | '1' | '2' | '3' | '4'
export type Font = 'grotesk' | 'expressive' | 'legible' | 'system'
export type Motion = 'lively' | 'calm'

export interface Look {
  accent: Accent
  mark: Mark
  paper: Paper
  radius: Radius
  font: Font
}

export interface Appearance extends Look {
  preset: string // a preset id, or 'custom'
  motion: Motion
}

export const PRESETS: { id: string; label: string; blurb: string; look: Look }[] = [
  { id: 'notebook', label: 'Notebook', blurb: 'Ink blue on cool paper, yellow highlighter.', look: { accent: 'indigo', mark: 'yellow', paper: 'cool', radius: '2', font: 'grotesk' } },
  { id: 'blueprint', label: 'Blueprint', blurb: 'Crisp corners, drafting blue.', look: { accent: 'sky', mark: 'cyan', paper: 'cool', radius: '1', font: 'grotesk' } },
  { id: 'matcha', label: 'Matcha', blurb: 'Calm greens, soft corners.', look: { accent: 'green', mark: 'yellow', paper: 'sage', radius: '3', font: 'expressive' } },
  { id: 'sakura', label: 'Sakura', blurb: 'Pink ink, rounded and friendly.', look: { accent: 'pink', mark: 'pink', paper: 'blush', radius: '4', font: 'expressive' } },
  { id: 'arcade', label: 'Arcade', blurb: 'Violet with a lime highlighter.', look: { accent: 'violet', mark: 'green', paper: 'neutral', radius: '1', font: 'expressive' } },
  { id: 'sunrise', label: 'Sunrise', blurb: 'Warm paper, orange ink.', look: { accent: 'orange', mark: 'yellow', paper: 'warm', radius: '3', font: 'grotesk' } },
  { id: 'graphite', label: 'Graphite', blurb: 'Pencil-grey, high legibility.', look: { accent: 'graphite', mark: 'yellow', paper: 'neutral', radius: '1', font: 'legible' } },
]

export const ACCENTS: Accent[] = ['indigo', 'blue', 'sky', 'teal', 'green', 'lime', 'amber', 'orange', 'red', 'pink', 'violet', 'graphite']
export const MARKS: Mark[] = ['yellow', 'pink', 'green', 'cyan', 'orange']
export const PAPERS: { id: Paper; label: string }[] = [
  { id: 'cool', label: 'Cool' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'warm', label: 'Warm' },
  { id: 'sage', label: 'Sage' },
  { id: 'blush', label: 'Blush' },
]
export const RADII: { id: Radius; label: string }[] = [
  { id: '0', label: 'Square' },
  { id: '1', label: 'Crisp' },
  { id: '2', label: 'Soft' },
  { id: '3', label: 'Round' },
  { id: '4', label: 'Bubbly' },
]
export const FONTS: { id: Font; label: string; sample: string }[] = [
  { id: 'grotesk', label: 'Grotesk', sample: "'Schibsted Grotesk Variable'" },
  { id: 'expressive', label: 'Expressive', sample: "'Bricolage Grotesque Variable'" },
  { id: 'legible', label: 'Legible', sample: "'Atkinson Hyperlegible Next Variable'" },
  { id: 'system', label: 'System', sample: 'system-ui' },
]

const KEY = 'prepbench-appearance'
const DEFAULT: Appearance = { preset: 'notebook', ...PRESETS[0].look, motion: 'lively' }
const FIELDS = ['accent', 'mark', 'paper', 'radius', 'font', 'motion'] as const

// Runs before first paint (inlined in the root route). Kept tiny and
// dependency-free; the attribute names match FIELDS.
export const APPEARANCE_SCRIPT = `try{var a=JSON.parse(localStorage.getItem('${KEY}')||'null');if(a)for(var k of ${JSON.stringify(FIELDS)})if(typeof a[k]==='string')document.documentElement.setAttribute('data-'+k,a[k])}catch(e){}`

const listeners = new Set<() => void>()
let cache: Appearance | null = null

function read(): Appearance {
  if (cache) return cache
  if (typeof localStorage === 'undefined') return DEFAULT
  try {
    cache = { ...DEFAULT, ...(JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Appearance> | null) }
  } catch {
    cache = DEFAULT
  }
  return cache
}

function apply(a: Appearance) {
  const root = document.documentElement
  for (const k of FIELDS) root.setAttribute(`data-${k}`, a[k])
}

function save(next: Appearance) {
  cache = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Applies to this page even if it can't be stored.
  }
  // Listeners run after the attributes change, so anything reading the
  // resolved colours (the code editor's theme) sees the new ones.
  const update = () => {
    apply(next)
    listeners.forEach((l) => l())
  }
  // Recolour in one smooth step where supported.
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  if (doc.startViewTransition && motionAllowed()) doc.startViewTransition(update)
  else update()
}

const matching = (look: Look) => PRESETS.find((p) => (Object.keys(look) as (keyof Look)[]).every((k) => p.look[k] === look[k]))?.id ?? 'custom'

export function applyPreset(id: string) {
  const p = PRESETS.find((x) => x.id === id)
  if (p) save({ ...read(), ...p.look, preset: p.id })
}

export function setLook<K extends keyof Look>(key: K, value: Look[K]) {
  const next = { ...read(), [key]: value }
  save({ ...next, preset: matching(next) })
}

export function setMotion(motion: Motion) {
  save({ ...read(), motion })
}

export function resetAppearance() {
  save(DEFAULT)
}

export function useAppearance(): Appearance {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      const onStorage = (e: StorageEvent) => {
        if (e.key !== KEY) return
        cache = null
        apply(read())
        l()
      }
      window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(l)
        window.removeEventListener('storage', onStorage)
      }
    },
    read,
    () => DEFAULT,
  )
}

// Spatial motion (celebrations, page transitions) only when the OS allows it
// and the user hasn't picked Calm.
export function motionAllowed() {
  if (typeof window === 'undefined') return false
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return document.documentElement.getAttribute('data-motion') !== 'calm'
}
