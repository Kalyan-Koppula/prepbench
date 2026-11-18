import { Link } from '@tanstack/react-router'
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { cx } from '../../components/ui'
import type { QuestId, QuestState, StageState } from '../quests'
import { BLOCK, BLOCK_STATES, CANDLE, CREST, CARRIAGE, CLOUD, DIGITS, DOOR, HEROES, LANTERN, MOON, OWL, PROP_FIXED, PROPS, SKY_LANTERN, SPRITE_PAL, STAR, TILES, WOOD, type HeroId, type Pal } from './art'
import { ACT_BIOMES, BIOMES, HOUSES, SKYLINES, SPIRE_WINDOWS, type Biome, type BiomePal } from './biomes'
import { frame, Pix, PixG, paint } from './Pix'

export const HERO_OF: Record<QuestId, HeroId> = { dsa: 'algomancer', frontend: 'pixelsmith', java: 'knight' }
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']
const SKY = 120
const GROUND = 24
const FH = 200

// ---------- Theme variables ----------

const VAR_KEYS: (keyof BiomePal)[] = ['far', 'near', 'T', 'U', 'B', 'D', 'band', 'text', 'muted', 'accent']

export function biomeVars(id: string): CSSProperties {
  const b = BIOMES[id]
  const out: Record<string, string> = {}
  for (const [m, p] of [
    ['d', b.d],
    ['n', b.n],
  ] as const) {
    out[`--qm-${m}-sky0`] = p.sky[0]
    out[`--qm-${m}-sky1`] = p.sky[1]
    for (const k of VAR_KEYS) out[`--qm-${m}-${k}`] = p[k] as string
  }
  return out as CSSProperties
}

const V = (k: string) => `var(--qm-${k})`
const GROUND_PAL: Pal = { T: V('T'), U: V('U'), B: V('B'), D: V('D'), P: V('road-p'), Q: V('road-q') }
const propPal = (b: Biome): Pal => ({ ...PROP_FIXED, ...WOOD, o: '#1a1328', f: b.d.f!, F: b.d.F!, s: b.d.s!, S: b.d.S!, c: b.d.c!, C: b.d.C! })
const TORCH_PAL = (b: Biome): Pal => ({ ...propPal(b), c: '#ff9d2e', C: '#fff4c2' })

export const actBiome = (quest: QuestId, act: number) => {
  const list = ACT_BIOMES[quest]
  return list[Math.min(act, list.length - 1)]
}

// ---------- Floor planning ----------

export interface FloorPlan {
  act: number
  firstOfAct: boolean
  global: number
  dir: 1 | -1
  stages: { index: number; slot: number }[]
  paved: 'all' | 'none' | 'hero'
  heroSlot?: number
}

export function planFloors(state: QuestState, S: number): FloorPlan[] {
  const n = state.stages.length
  const here = Math.min(state.current, n - 1)
  const beaten = state.current >= n
  const byAct = new Map<number, number[]>()
  state.stages.forEach((s, i) => byAct.set(s.def.act, [...(byAct.get(s.def.act) ?? []), i]))
  const floors: FloorPlan[] = []
  for (const [act, idx] of [...byAct.entries()].sort((a, b) => a[0] - b[0])) {
    for (let k = 0; k < idx.length; k += S) {
      const global = floors.length
      const dir: 1 | -1 = global % 2 ? -1 : 1
      const chunk = idx.slice(k, k + S).map((index, i) => ({ index, slot: dir === 1 ? i : S - 1 - i }))
      const hasHero = chunk.find((c) => c.index === here)
      floors.push({ act, firstOfAct: k === 0, global, dir, stages: chunk, paved: 'none', heroSlot: hasHero?.slot })
    }
  }
  const heroFloor = floors.findIndex((f) => f.heroSlot !== undefined)
  floors.forEach((f, i) => (f.paved = beaten || i < heroFloor ? 'all' : i === heroFloor ? 'hero' : 'none'))
  return floors
}

// ---------- Scenery ----------

function skylinePath(name: string, W: number, offset: number) {
  const sk = SKYLINES[name]
  let d = ''
  for (let c = 0, x = 0; x < W; c++, x += 3) {
    const h = sk.h[(c + offset) % 32] * 3
    if (!h) continue
    d += sk.top ? `M${x} 0h3v${h}h-3z` : `M${x} ${SKY - h}h3v${h}h-3z`
  }
  return d
}

function Tile({ id, grid, y }: { id: string; grid: string[]; y: number }) {
  return (
    <pattern id={id} width={24} height={24} patternUnits="userSpaceOnUse" y={y}>
      <PixG grid={grid} pal={GROUND_PAL} />
    </pattern>
  )
}

const snap = (v: number) => Math.round(v / 3) * 3

export interface Geometry {
  W: number
  M: number
  S: number
}

const colX = (g: Geometry, slot: number) => g.M + (slot + 0.5) * ((g.W - 2 * g.M) / g.S)

function FloorArt({ plan, biomeId, g, uid, first, last, realmFirst, quest, showCarriage, stageCount }: { plan: FloorPlan; biomeId: string; g: Geometry; uid: string; first: boolean; last: boolean; realmFirst: boolean; quest: QuestId; showCarriage: boolean; stageCount: number }) {
  const b = BIOMES[biomeId]
  const { W, M, S } = g
  const house = HOUSES[quest]
  const pp = propPal(b)
  const id = (k: string) => `${uid}-${plan.global}-${k}`
  const paved = plan.paved === 'all' ? W : plan.paved === 'hero' && plan.heroSlot !== undefined ? (plan.dir > 0 ? colX(g, plan.heroSlot) : W - colX(g, plan.heroSlot)) : 0
  const cx = (k: number) => colX(g, plan.dir > 0 ? k : S - 1 - k)

  // Props sit between pairs of stages and in empty slots.
  const props: { name: string; x: number }[] = []
  for (let k = 0; k < plan.stages.length - 1; k += 2) props.push({ name: b.props[(k / 2) % 3], x: (cx(k) + cx(k + 1)) / 2 })
  for (let k = plan.stages.length; k < S; k++) props.push({ name: b.props[k % 3], x: cx(k) })
  void stageCount

  const stars = Array.from({ length: Math.floor(W / 40) }, (_, i) => ({ x: snap((i * 97 + 13) % W), y: snap(6 + ((i * 53) % 60)), bright: i % 3 === 0, delay: (i % 5) * -0.6 }))

  return (
    <svg viewBox={`0 0 ${W} ${FH}`} preserveAspectRatio="none" shapeRendering="crispEdges" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: V('sky0') }} />
          <stop offset="1" style={{ stopColor: V('sky1') }} />
        </linearGradient>
        <Tile id={id('ground')} grid={TILES[b.ground]} y={SKY} />
        <Tile id={id('road')} grid={TILES.road} y={SKY} />
        <pattern id={id('ladder')} width={24} height={24} patternUnits="userSpaceOnUse">
          <PixG grid={TILES.ladder} pal={WOOD} />
        </pattern>
      </defs>
      <rect width={W} height={SKY} fill={`url(#${id('sky')})`} />

      {/* Sky decor */}
      {!b.indoor && (
        <g className="qm-n">
          {stars.map((s, i) => (
            <rect key={i} x={s.x} y={s.y} width={3} height={3} fill="#fff6d0" className="qm-twinkle" style={{ animationDelay: `${s.delay}s`, opacity: s.bright ? 0.9 : 0.55 }} />
          ))}
          {realmFirst && <PixG grid={MOON.grid} pal={MOON.pal} x={snap(W - M - 60)} y={9} />}
        </g>
      )}
      {!b.indoor && (
        <g className="qm-d">
          <PixG grid={CLOUD.grid} pal={CLOUD.pal} x={snap(W * 0.18)} y={12} className="qm-drift" />
          <PixG grid={CLOUD.grid} pal={CLOUD.pal} x={snap(W * 0.66)} y={24} className="qm-drift" />
        </g>
      )}
      <path d={skylinePath(b.far, W, 16)} {...paint(V('far'))} />
      {b.far === 'spires' && (
        <g className="qm-n">
          {Array.from({ length: Math.ceil(W / 3) }, (_, c) =>
            SPIRE_WINDOWS.filter(([cc]) => cc === (c + 16) % 32).map(([, h], k) => <rect key={`${c}-${k}`} x={c * 3} y={SKY - h * 3 - 6} width={3} height={6} fill="#ffd36b" />),
          )}
        </g>
      )}
      {b.sky.includes('window') &&
        Array.from({ length: Math.ceil((S - 1) / 2) }, (_, j) => {
          const x = M + ((j * 2 + 1) * (W - 2 * M)) / S
          return <PixG key={j} grid={PROPS.window} pal={{ ...PROP_FIXED, o: '#1a1328', S: b.d.S! }} x={snap(x - 12)} y={18} />
        })}
      {b.sky.includes('skyLantern') && (
        <g className="qm-n">
          {Array.from({ length: 5 }, (_, i) => (
            <PixG key={i} grid={SKY_LANTERN.A} pal={SKY_LANTERN.pal} x={snap((i * 211 + 80) % W)} y={snap(14 + ((i * 37) % 40))} className="qm-float" />
          ))}
        </g>
      )}
      {b.sky.includes('candle') &&
        Array.from({ length: 6 }, (_, i) => <PixG key={i} grid={CANDLE.lit} pal={CANDLE.pal} x={snap((i * 173 + 50) % W)} y={snap(6 + ((i * 29) % 30))} className="qm-float" />)}
      <path d={skylinePath(b.near, W, b.indoor ? 3 : 7)} {...paint(V('near'))} />

      {/* Ladders: in from the floor above, out through a shaft in the earth */}
      {!first && <rect x={plan.dir > 0 ? 12 : W - 36} y={0} width={24} height={SKY} fill={`url(#${id('ladder')})`} />}

      {/* Props */}
      <g className="qm-prop">
        {props.map((p, i) => {
          const grid = PROPS[p.name]
          const pal = p.name === 'owl' ? OWL.pal : p.name === 'candle' ? CANDLE.pal : pp
          return <PixG key={i} grid={grid} pal={pal} x={snap(p.x - (grid[0].length * 3) / 2)} y={SKY - grid.length * 3} />
        })}
        {showCarriage && realmFirst && <PixG grid={CARRIAGE.A} pal={{ ...CARRIAGE.pal, k: house.color, K: house.dark }} x={4} y={SKY - 36} />}
      </g>

      {/* Ground, the lit road walked so far, and the label band */}
      <rect y={SKY} width={W} height={GROUND} fill={`url(#${id('ground')})`} />
      {paved > 0 && <rect x={plan.dir > 0 ? 0 : W - paved} y={SKY} width={paved} height={GROUND} fill={`url(#${id('road')})`} />}
      <rect y={SKY + GROUND} width={W} height={FH - SKY - GROUND} {...paint(V('band'))} />
      <rect y={SKY + GROUND} width={W} height={3} fill="#000" opacity={0.25} />
      {!last && (
        <>
          <rect x={plan.dir > 0 ? W - 36 : 12} y={SKY + GROUND} width={24} height={FH - SKY - GROUND} fill="#000" opacity={0.45} />
          <rect x={plan.dir > 0 ? W - 36 : 12} y={SKY + GROUND} width={24} height={FH - SKY - GROUND} fill={`url(#${id('ladder')})`} />
        </>
      )}
    </svg>
  )
}

// ---------- Stage nodes ----------

const STAR_EMPTY: Pal = { ...STAR.empty, o: V('muted') }

function Stars({ n }: { n: number }) {
  return (
    <svg width={62} height={18} viewBox="0 0 62 18" shapeRendering="crispEdges" aria-hidden>
      {[0, 1, 2].map((k) => (
        <PixG key={k} grid={STAR.grid} pal={k < n ? STAR.full : STAR_EMPTY} x={k * 22} p={2} />
      ))}
    </svg>
  )
}

function Stone({ num, pal, fog }: { num: number; pal: Pal; fog: boolean }) {
  const str = String(num)
  const gx = Math.round((12 - (str.length * 4 - 1)) / 2) * 3
  return (
    <svg width={36} height={36} viewBox="0 0 36 36" shapeRendering="crispEdges" aria-hidden>
      <PixG grid={BLOCK} pal={pal} />
      {[...str].map((d, i) => (
        <PixG key={i} grid={DIGITS[d]} pal={{ n: pal.n }} x={gx + i * 12} y={9} />
      ))}
      {fog && (
        <g opacity={0.45} style={{ fill: V('sky1') }}>
          {Array.from({ length: 72 }, (_, k) => {
            const yy = Math.floor(k / 6)
            const xx = (k % 6) * 2 + (yy % 2)
            return <rect key={k} x={xx * 3} y={yy * 3} width={3} height={3} />
          })}
        </g>
      )}
    </svg>
  )
}

function StoneFor({ s, index, current, fog, quest }: { s: StageState; index: number; current: boolean; fog: boolean; quest: QuestId }) {
  const key = quest === 'dsa' ? 'clearedDsa' : quest === 'frontend' ? 'clearedFrontend' : 'clearedJava'
  if (s.cleared) return <Stone num={index + 1} pal={BLOCK_STATES[key]} fog={false} />
  if (current) return <Stone num={index + 1} pal={BLOCK_STATES.current} fog={false} />
  return (
    <>
      <span className="qm-d block">
        <Stone num={index + 1} pal={BLOCK_STATES[fog ? 'fogDay' : 'upcomingDay']} fog={fog} />
      </span>
      <span className="qm-n">
        <Stone num={index + 1} pal={BLOCK_STATES[fog ? 'fogNight' : 'upcomingNight']} fog={fog} />
      </span>
    </>
  )
}

function Hero({ quest, flip, className, style }: { quest: QuestId; flip?: boolean; className?: string; style?: CSSProperties }) {
  const h = HEROES[HERO_OF[quest]]
  return <Pix grid={h.A} b={frame(h.A, h.B)} pal={SPRITE_PAL} flip={flip} className={className} style={style} />
}

export { Hero }

function Corners() {
  const c = '#ffd84a'
  return (
    <svg width={48} height={48} viewBox="0 0 48 48" shapeRendering="crispEdges" aria-hidden className="qm-pulse pointer-events-none absolute -top-[6px] -left-[6px]">
      <path d="M0 0h9v3H3v6H0z M48 0v9h-3V3h-6V0z M0 48v-9h3v6h6v3z M48 48h-9v-3h6v-6h3z" fill={c} />
    </svg>
  )
}

const LANTERN_B = frame(LANTERN.A, LANTERN.B)
const DOOR_OPEN = frame(DOOR.A, DOOR.open)

function StageNode({ s, index, state, quest, x, colPct, flip }: { s: StageState; index: number; state: QuestState; quest: QuestId; x: string; colPct: number; flip: boolean }) {
  const n = state.stages.length
  const here = Math.min(state.current, n - 1)
  const current = index === here
  const beaten = state.current >= n
  const fog = index - state.current > 2 && !s.cleared
  const isBoss = !!s.def.boss
  const house = HOUSES[quest]
  const actStart = index === 0 || state.stages[index - 1].def.act !== s.def.act
  const label = `${actStart ? `${actName(quest, state, s.def.act)}. ` : ''}Stage ${index + 1}${isBoss ? ' (final trial)' : ''}: ${s.def.title}. ${s.def.boss?.kind === 'mock' ? (s.done ? `Best score ${s.done}` : 'Not attempted') : `${s.done} of ${s.total} done`}. ${s.stars} of 3 stars${s.cleared ? ', passed' : ''}${current && !beaten ? ', you are here' : ''}.`
  const biome = BIOMES[actBiome(quest, s.def.act)]
  const link = s.def.link

  return (
    <li className="absolute top-[60%] -translate-x-1/2" style={{ left: x, width: `calc(${colPct}% - 8px)` }}>
      <Link
        to={link.to as never}
        params={link.params as never}
        search={(link.search ?? {}) as never}
        hash={link.hash}
        aria-label={label}
        className="qm-node flex flex-col items-center"
        style={{ marginTop: isBoss ? -72 : -36 }}
      >
        {isBoss ? (
          <span className="qm-stone relative block">
            <Pix grid={s.cleared ? DOOR_OPEN : DOOR.A} pal={{ ...DOOR.pal, k: house.color, K: house.light }} />
            <span className="qm-prop absolute bottom-0 -left-[30px]">
              <Pix grid={PROPS.torch} pal={TORCH_PAL(biome)} />
            </span>
            <span className="qm-prop absolute bottom-0 -right-[30px]">
              <Pix grid={PROPS.torch} pal={TORCH_PAL(biome)} />
            </span>
            {current && (
              <span className="pointer-events-none absolute bottom-0" style={beaten ? { left: 12 } : flip ? { left: 102 } : { right: 102 }}>
                <Hero quest={quest} flip={flip} />
              </span>
            )}
          </span>
        ) : (
          <span className="qm-stone relative block size-9">
            <StoneFor s={s} index={index} current={current} fog={fog} quest={quest} />
            {s.cleared && !current && (
              <span className="pointer-events-none absolute bottom-full left-[9px]">
                <span className="qm-n absolute -top-[3px] -left-[6px] size-[30px]" style={{ background: 'radial-gradient(closest-side, rgb(255 207 92 / .45), transparent)' }} />
                <span className="relative block" style={{ ['--qm-dur' as string]: `${0.7 + (index % 4) * 0.1}s` }}>
                  <Pix grid={LANTERN.A} b={LANTERN_B} pal={LANTERN.pal} />
                </span>
                {s.stars === 3 && <span className="qm-blink absolute -top-[6px] left-[7px] size-[3px] bg-[#fff6c8]" />}
              </span>
            )}
            {current && (
              <>
                <Corners />
                <span className="pointer-events-none absolute -top-[3px] left-[3px] h-[3px] w-[30px] bg-black/25" />
                <span className="pointer-events-none absolute bottom-full -left-[6px]">
                  <Hero quest={quest} flip={flip} />
                </span>
              </>
            )}
          </span>
        )}
        <span className="mt-[29px] block">
          <Stars n={s.stars} />
        </span>
        <span className={cx('qm-label mt-1 line-clamp-2 w-full text-center text-[11.5px] leading-[12.5px]', current ? 'font-bold' : 'font-medium')} style={{ color: fog ? V('muted') : V('text') }} aria-hidden>
          {s.def.title}
        </span>
      </Link>
    </li>
  )
}

// ---------- Acts ----------

export function actName(quest: QuestId, state: QuestState, act: number) {
  const name = state.def.acts[act] ?? ''
  return quest === 'java' ? name.replace(/^Week (\d+): /, 'Week $1, ') : `Term ${ROMAN[act]}, ${name}`
}

function bannerText(quest: QuestId, state: QuestState, act: number, short: boolean) {
  const name = state.def.acts[act] ?? ''
  if (quest === 'java') {
    const m = /^Week (\d+): (.*)$/.exec(name)
    return m ? `WEEK ${m[1]} · ${(short ? m[2].replace(/^The /, '') : m[2]).toUpperCase()}` : name.toUpperCase()
  }
  return `TERM ${ROMAN[act]} · ${(short ? name.replace(/^The /, '') : name).toUpperCase()}`
}

function Banner({ text, dir, M, W, children, as = 'h3' }: { text: string; dir: 1 | -1; M: number; W: number; children?: ReactNode; as?: 'h3' | 'span' }) {
  const Tag = as
  return (
    <Tag
      className="absolute top-[3%] flex h-[22px] max-w-[calc(100%-24px)] items-center gap-3 px-3.5 font-mono text-[11px] font-bold tracking-[1px] uppercase"
      style={{ background: V('band'), color: V('text'), boxShadow: `0 3px 0 0 ${V('accent')}`, [dir > 0 ? 'left' : 'right']: `${(M / W) * 100}%` }}
    >
      <span aria-hidden className="absolute top-[3px] -left-[3px] h-4 w-[3px]" style={{ background: V('band') }} />
      <span aria-hidden className="absolute top-[3px] -right-[3px] h-4 w-[3px]" style={{ background: V('band') }} />
      <span className="truncate">{text}</span>
      {children}
    </Tag>
  )
}

function Floor({ plan, state, quest, g, uid, first, last, mobile }: { plan: FloorPlan; state: QuestState; quest: QuestId; g: Geometry; uid: string; first: boolean; last: boolean; mobile: boolean }) {
  const biomeId = actBiome(quest, plan.act)
  const colPct = ((g.W - 2 * g.M) / g.S / g.W) * 100
  return (
    <div className="qm-floor relative w-full" style={{ ...biomeVars(biomeId), aspectRatio: `${g.W} / ${FH}` }}>
      <FloorArt plan={plan} biomeId={biomeId} g={g} uid={uid} first={first} last={last} realmFirst={plan.global === 0} quest={quest} showCarriage={!mobile} stageCount={state.stages.length} />
      {plan.firstOfAct && <Banner text={bannerText(quest, state, plan.act, mobile)} dir={plan.dir} M={g.M} W={g.W} />}
      <ol start={plan.stages[0].index + 1}>
        {plan.stages.map(({ index, slot }) => (
          <StageNode key={index} s={state.stages[index]} index={index} state={state} quest={quest} x={`${(colX(g, slot) / g.W) * 100}%`} colPct={colPct} flip={plan.dir < 0} />
        ))}
      </ol>
    </div>
  )
}

const DESKTOP: Geometry = { W: 1100, M: 56, S: 6 }
const PHONE: Geometry = { W: 360, M: 28, S: 3 }

function CollapsedAct({ quest, state, act, onOpen }: { quest: QuestId; state: QuestState; act: number; onOpen: () => void }) {
  const biomeId = actBiome(quest, act)
  const b = BIOMES[biomeId]
  const uid = useId()
  const stages = state.stages.filter((s) => s.def.act === act)
  const cleared = stages.filter((s) => s.cleared).length
  const stars = stages.reduce((n, s) => n + s.stars, 0)
  const W = PHONE.W
  return (
    <button type="button" aria-expanded={false} onClick={onOpen} className="qm-floor relative block w-full text-left" style={{ ...biomeVars(biomeId), aspectRatio: `${W} / 59` }}>
      <svg viewBox={`0 0 ${W} 59`} preserveAspectRatio="none" shapeRendering="crispEdges" className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <linearGradient id={`${uid}-s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: V('sky0') }} />
            <stop offset="1" style={{ stopColor: V('sky1') }} />
          </linearGradient>
          <Tile id={`${uid}-g`} grid={TILES[b.ground]} y={32} />
        </defs>
        <rect width={W} height={32} fill={`url(#${uid}-s)`} />
        <path d={skylinePath(b.near, W, 5)} transform={`translate(0 ${32 - SKY})`} {...paint(V('near'))} />
        <rect y={32} width={W} height={24} fill={`url(#${uid}-g)`} />
        <rect y={56} width={W} height={3} fill="#000" opacity={0.3} />
      </svg>
      <span className="absolute inset-x-3 top-[10%] flex h-[22px] items-center justify-between gap-2 px-3 font-mono text-[11px] font-bold tracking-[1px]" style={{ background: V('band'), color: V('text') }}>
        <span className="truncate">{bannerText(quest, state, act, true)}</span>
        <span className="shrink-0 tabular-nums">
          {cleared}/{stages.length} ★{stars} ▸
        </span>
      </span>
    </button>
  )
}

export function QuestScene({ quest, state }: { quest: QuestId; state: QuestState }) {
  const uid = useId()
  const n = state.stages.length
  const hereAct = state.stages[Math.min(state.current, n - 1)].def.act
  const desktop = planFloors(state, DESKTOP.S)
  const phone = planFloors(state, PHONE.S)
  const [open, setOpen] = useState<Set<number>>(() => new Set([0]))
  // Progress arrives after hydration; open the act the student is in.
  useEffect(() => setOpen((o) => (o.has(hereAct) ? o : new Set([...o, hereAct]))), [hereAct])
  const acts = [...new Set(phone.map((f) => f.act))]

  return (
    <div className="qm-anim">
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="qm-night">
          <feComponentTransfer>
            <feFuncR type="linear" slope="0.7" />
            <feFuncG type="linear" slope="0.7" />
            <feFuncB type="linear" slope="0.78" />
          </feComponentTransfer>
        </filter>
      </svg>
      <div className="hidden md:block">
        {desktop.map((f, i) => (
          <Floor key={i} plan={f} state={state} quest={quest} g={DESKTOP} uid={`${uid}d`} first={i === 0} last={i === desktop.length - 1} mobile={false} />
        ))}
      </div>
      <div className="md:hidden">
        {acts.map((act) =>
          open.has(act) ? (
            <section key={act} aria-label={actName(quest, state, act)}>
              {phone
                .filter((f) => f.act === act)
                .map((f) => (
                  <Floor key={f.global} plan={f} state={state} quest={quest} g={PHONE} uid={`${uid}m`} first={f.global === 0} last={f.global === phone.length - 1} mobile />
                ))}
            </section>
          ) : (
            <CollapsedAct key={act} quest={quest} state={state} act={act} onOpen={() => setOpen((o) => new Set([...o, act]))} />
          ),
        )}
      </div>
    </div>
  )
}

export function CrestIcon({ quest, p = 2 }: { quest: QuestId; p?: number }) {
  const house = HOUSES[quest]
  const g = CREST_BASE.map((r) => r.split(''))
  for (const [row, str] of CREST_EMBLEMS[house.crest]) [...str].forEach((ch, i) => ch === 'e' && (g[row][3 + i] = 'e'))
  return <Pix grid={g.map((r) => r.join(''))} pal={{ o: '#1a1328', f: house.color, F: house.dark, e: '#ffd84a', y: '#f7c948' }} p={p} />
}

const CREST_BASE = CREST.base
const CREST_EMBLEMS = CREST as unknown as Record<string, [number, string][]>

export { ROMAN, FH }
export type { Biome }
