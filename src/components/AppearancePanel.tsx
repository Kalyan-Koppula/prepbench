// Appearance settings: presets (each previewed in its own colours), then
// accent, highlighter, paper, corners, typeface, light/dark and motion.
import type { ReactNode } from 'react'
import { ACCENTS, applyPreset, FONTS, MARKS, PAPERS, PRESETS, RADII, resetAppearance, setLook, setMotion, useAppearance, type Look } from '../lib/appearance'
import { setMode, useMode } from '../lib/theme'
import { cx } from './ui'

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-[13px] font-semibold text-ink">{label}</legend>
      {children}
    </fieldset>
  )
}

// One radio, styled as whatever the option needs.
function Choice({ name, checked, onChange, label, className, children }: { name: string; checked: boolean; onChange: () => void; label: string; className?: string; children: ReactNode }) {
  return (
    <label title={label} className={cx('pb-press relative cursor-pointer', className)}>
      <input type="radio" name={name} checked={checked} onChange={onChange} className="peer sr-only" aria-label={label} />
      {children}
    </label>
  )
}

function PresetCard({ id, label, look, active }: { id: string; label: string; look: Look; active: boolean }) {
  return (
    <Choice name="pb-preset" checked={active} onChange={() => applyPreset(id)} label={label}>
      <span
        className={cx(
          'pb-theme block overflow-hidden rounded-lg border bg-paper p-2 transition-[border-color,box-shadow] peer-focus-visible:ring-2 peer-focus-visible:ring-accent',
          active ? 'border-accent shadow-[0_0_0_1px_var(--accent)]' : 'border-rule hover:border-rule-strong',
        )}
        data-accent={look.accent}
        data-mark={look.mark}
        data-paper={look.paper}
        data-radius={look.radius}
        data-font={look.font}
      >
        <span className="flex items-center gap-1" aria-hidden>
          <span className="size-2.5 rounded-sm bg-accent" />
          <span className="size-2.5 rounded-sm bg-accent" />
          <span className="size-2.5 rounded-sm bg-mark" />
          <span className="size-2.5 rounded-sm border border-rule-strong" />
          <span className="ml-auto h-3.5 w-6 rounded-md bg-accent" />
        </span>
        <span className="mt-2 block font-[family-name:var(--font-heading)] text-[13px] leading-tight font-semibold text-ink">
          <span className="pb-sweep-static">{label}</span>
        </span>
      </span>
    </Choice>
  )
}

export function AppearancePanel({ compact = false }: { compact?: boolean }) {
  const a = useAppearance()
  const mode = useMode()
  return (
    <div className="grid gap-4">
      <Group label="Theme">
        <div className={cx('grid gap-2', compact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4')}>
          {PRESETS.map((p) => (
            <PresetCard key={p.id} id={p.id} label={p.label} look={p.look} active={a.preset === p.id} />
          ))}
        </div>
        {a.preset === 'custom' && <p className="mt-1.5 text-xs text-graphite">Custom mix. Pick a theme to start over from it.</p>}
      </Group>

      <Group label="Accent">
        <div className="flex flex-wrap gap-1.5">
          {ACCENTS.map((c) => (
            <Choice key={c} name="pb-accent" checked={a.accent === c} onChange={() => setLook('accent', c)} label={`${c} accent`}>
              <span className="pb-theme block rounded-full p-0.5 ring-accent peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" data-accent={c}>
                <span className="block size-6 rounded-full bg-accent" />
              </span>
            </Choice>
          ))}
        </div>
      </Group>

      <div className="grid grid-cols-2 gap-4">
        <Group label="Highlighter">
          <div className="flex flex-wrap gap-1.5">
            {MARKS.map((m) => (
              <Choice key={m} name="pb-mark" checked={a.mark === m} onChange={() => setLook('mark', m)} label={`${m} highlighter`}>
                <span className="pb-theme block rounded-md p-0.5 ring-ink peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-accent" data-mark={m}>
                  <span className="block h-5 w-6 -skew-x-12 rounded-sm bg-mark" />
                </span>
              </Choice>
            ))}
          </div>
        </Group>
        <Group label="Paper">
          <div className="flex flex-wrap gap-1.5">
            {PAPERS.map((p) => (
              <Choice key={p.id} name="pb-paper" checked={a.paper === p.id} onChange={() => setLook('paper', p.id)} label={`${p.label} paper`}>
                <span className="pb-theme block rounded-md p-0.5 ring-ink peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-accent" data-paper={p.id}>
                  <span className="block size-6 rounded-sm border border-rule-strong bg-paper" />
                </span>
              </Choice>
            ))}
          </div>
        </Group>
      </div>

      <Group label="Corners">
        <div className="grid grid-cols-5 gap-1 rounded-lg bg-sunken p-1">
          {RADII.map((r) => (
            <Choice key={r.id} name="pb-radius" checked={a.radius === r.id} onChange={() => setLook('radius', r.id)} label={`${r.label} corners`}>
              <span className="flex flex-col items-center gap-1 rounded-md py-1.5 text-[11px] text-graphite peer-checked:bg-raised peer-checked:text-ink peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                <span className="pb-theme block size-5 border-t-2 border-l-2 border-current" data-radius={r.id} style={{ borderTopLeftRadius: 'calc(0.6rem * var(--radius-scale))' }} />
                {r.label}
              </span>
            </Choice>
          ))}
        </div>
      </Group>

      <Group label="Typeface">
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-sunken p-1">
          {FONTS.map((f) => (
            <Choice key={f.id} name="pb-font" checked={a.font === f.id} onChange={() => setLook('font', f.id)} label={`${f.label} typeface`}>
              <span className="flex flex-col items-center rounded-md py-1.5 text-[11px] text-graphite peer-checked:bg-raised peer-checked:text-ink peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                <span className="text-lg leading-none font-semibold text-ink" style={{ fontFamily: f.sample }}>
                  Aa
                </span>
                {f.label}
              </span>
            </Choice>
          ))}
        </div>
      </Group>

      <div className="grid grid-cols-2 gap-4">
        <Group label="Light or dark">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-sunken p-1">
            {(['system', 'light', 'dark'] as const).map((m) => (
              <Choice key={m} name="pb-mode" checked={mode === m} onChange={() => setMode(m)} label={m === 'system' ? 'Follow the system' : `Always ${m}`}>
                <span className="block rounded-md py-1 text-center text-xs text-graphite capitalize peer-checked:bg-raised peer-checked:text-ink peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent">{m === 'system' ? 'Auto' : m}</span>
              </Choice>
            ))}
          </div>
        </Group>
        <Group label="Motion">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-sunken p-1">
            {(['lively', 'calm'] as const).map((m) => (
              <Choice key={m} name="pb-motion" checked={a.motion === m} onChange={() => setMotion(m)} label={m === 'lively' ? 'Lively: animations and celebrations' : 'Calm: no animations'}>
                <span className="block rounded-md py-1 text-center text-xs text-graphite capitalize peer-checked:bg-raised peer-checked:text-ink peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent">{m}</span>
              </Choice>
            ))}
          </div>
        </Group>
      </div>

      <button type="button" onClick={resetAppearance} className="justify-self-start text-xs text-graphite underline underline-offset-2 hover:text-ink">
        Back to the default look
      </button>
    </div>
  )
}
