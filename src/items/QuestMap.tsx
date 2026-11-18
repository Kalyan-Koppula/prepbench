import { Link } from '@tanstack/react-router'
import { useMemo } from 'react'
import { useStats } from '../lib/events'
import { CANDLE, LANTERN, STAR, TILES } from './academy/art'
import { BIOMES, HOUSES } from './academy/biomes'
import { Pix, PixG, PixText } from './academy/Pix'
import { actBiome, biomeVars, CrestIcon, Hero, QuestScene, ROMAN } from './academy/Scene'
import { ItemLink } from './ItemNav'
import { quests, questState, type QuestId, type QuestState } from './quests'
import { useItemStatus } from './status'

// The HUD is a dark game panel in both themes.
const HUD = { panel: '#1d1a33', line: '#0c0a17', hi: '#3a3460', text: '#fff6e0', muted: '#c8bfe0', gold: '#ffd84a' }
const HUB: Record<QuestId, string> = { dsa: '/dsa', frontend: '/frontend', java: '/java' }
const GROUND_PAL = { T: 'var(--qm-T)', U: 'var(--qm-U)', B: 'var(--qm-B)', D: 'var(--qm-D)' }
const LANTERN_HEAD = LANTERN.A.slice(0, 7)

export function useQuest(quest: QuestId) {
  const statusOf = useItemStatus()
  const stats = useStats()
  return useMemo(() => questState(quests()[quest], statusOf, stats), [quest, statusOf, stats])
}

const hereOf = (state: QuestState) => state.stages[Math.min(state.current, state.stages.length - 1)]

// The hero standing on a few tiles of the act they are in, under its sky.
function Portrait({ quest, state, size }: { quest: QuestId; state: QuestState; size: number }) {
  const biome = actBiome(quest, hereOf(state).def.act)
  const ground = TILES[BIOMES[biome].ground]
  return (
    <span className="qm-floor relative block shrink-0 overflow-hidden" style={{ ...biomeVars(biome), width: size, height: size, background: 'linear-gradient(var(--qm-sky0), var(--qm-sky1))' }}>
      <svg width={size} height={24} viewBox={`0 0 ${size} 24`} shapeRendering="crispEdges" className="absolute bottom-0 left-0" aria-hidden>
        {Array.from({ length: Math.ceil(size / 24) }, (_, i) => (
          <PixG key={i} grid={ground} pal={GROUND_PAL} x={i * 24} />
        ))}
      </svg>
      <span className="absolute bottom-6 left-1/2 block -translate-x-1/2 leading-none">
        <Hero quest={quest} className="block" />
      </span>
    </span>
  )
}

const LABEL = 'w-[84px] shrink-0 font-mono text-[11px] font-bold tracking-[1px]'

function Meter({ label, value, color, hint }: { label: string; value: number; color: string; hint: string }) {
  const pct = Math.round(value * 100)
  const filled = Math.round(value * 10)
  return (
    <div className="flex items-center gap-3" title={hint}>
      <span className={LABEL} style={{ color: HUD.muted }}>
        {label.toUpperCase()}
      </span>
      <span role="img" aria-label={`${label} ${pct} percent`} className="flex flex-1 gap-[3px]">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="h-3 max-w-[15px] flex-1" style={{ background: i < filled ? color : HUD.hi }} />
        ))}
      </span>
      <span className="w-9 shrink-0 text-right font-mono text-[11px] font-bold tabular-nums" style={{ color: HUD.text }}>
        {pct}%
      </span>
    </div>
  )
}

function Candles({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  return (
    <div className="flex items-center gap-3" title="Finished items that aren't overdue for review. Overdue reviews burn the candles down.">
      <span className={LABEL} style={{ color: HUD.muted }}>
        FRESH
      </span>
      <span role="img" aria-label={`Fresh ${pct} percent`} className="flex flex-1 gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Pix key={i} grid={value >= (i + 1) / 5 ? CANDLE.lit : value >= i / 5 + 0.1 ? CANDLE.low : CANDLE.out} pal={CANDLE.pal} p={2} />
        ))}
      </span>
      <span className="w-9 shrink-0 text-right font-mono text-[11px] font-bold tabular-nums" style={{ color: HUD.text }}>
        {pct}%
      </span>
    </div>
  )
}

function Hud({ quest, state }: { quest: QuestId; state: QuestState }) {
  const house = HOUSES[quest]
  const n = state.stages.length
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4 p-3 sm:p-4" style={{ background: HUD.panel, boxShadow: `inset 0 3px 0 ${HUD.hi}` }}>
      <div className="flex min-w-0 flex-1 basis-80 items-start gap-4">
        <span className="px-box block shrink-0" style={{ ['--px-c' as string]: HUD.line }}>
          <Portrait quest={quest} state={state} size={72} />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-[1.5px] uppercase" style={{ color: HUD.muted }}>
            <CrestIcon quest={quest} />
            <span className="truncate">
              <span className="hidden sm:inline">{state.def.realm} · </span>
              {house.name}
            </span>
          </p>
          <h2 id={`quest-${quest}`} className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-xl font-extrabold tracking-[1px] uppercase" style={{ color: HUD.text }}>
              {state.def.name}
            </span>
            <span className="inline-flex h-5 items-center px-2.5 font-mono text-[11px] font-bold text-white uppercase" style={{ background: house.dark }}>
              {state.rank}
            </span>
          </h2>
          <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[13px] font-bold tabular-nums" aria-hidden>
            <span className="flex items-center gap-1.5">
              <PixText text="LV" color={HUD.gold} />
              <PixText text={String(state.level)} color={HUD.text} />
            </span>
            <span className="flex items-center gap-1.5" style={{ color: HUD.text }}>
              <Pix grid={STAR.grid} pal={STAR.full} p={2} />
              {state.stars}
            </span>
            <span className="flex items-center gap-1.5" style={{ color: HUD.text }}>
              <Pix grid={LANTERN_HEAD} pal={LANTERN.pal} p={2} />
              {state.cleared}/{n}
            </span>
            <span style={{ color: HUD.gold }}>{state.points} PTS</span>
          </p>
          <p className="sr-only">
            Level {state.level}, {state.rank}. {state.stars} stars, {state.cleared} of {n} classes passed, {state.points} house points.
          </p>
        </div>
      </div>
      <div className="w-full space-y-2.5 md:w-[340px]">
        <Meter label="Progress" value={state.progress} color={HUD.gold} hint="Share of this realm's items finished" />
        <Meter label="Mastery" value={state.mastery} color={house.light} hint="Finished items that survived three spaced reviews" />
        <Candles value={state.freshness} />
      </div>
    </div>
  )
}

function Objective({ state }: { state: QuestState }) {
  const n = state.stages.length
  const here = hereOf(state)
  const beaten = state.current >= n
  const boss = here.def.boss
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-3 py-3 sm:px-4" style={{ background: HUD.panel, borderTop: `3px solid ${HUD.line}` }}>
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-mono text-[11px] font-bold tracking-[1px]" style={{ color: HUD.gold }}>
          {beaten ? 'ALL CLASSES PASSED' : boss ? 'FINAL TRIAL' : `NEXT CLASS · ${state.current + 1}`}
        </p>
        <p className="mt-0.5 text-sm font-bold" style={{ color: HUD.text }}>
          {beaten ? (
            `${state.def.name} has passed every class. Keep the stars by keeping reviews fresh.`
          ) : (
            <>
              {here.def.title}{' '}
              <span className="font-normal" style={{ color: HUD.muted }}>
                {boss?.kind === 'mock'
                  ? `· Score 80 or more to pass${here.done ? ` (best so far ${here.done})` : ''}`
                  : `· ${here.done}/${here.total} done · ${Math.max(0, Math.ceil(here.total * 0.6) - here.done)} more to clear`}
              </span>
            </>
          )}
        </p>
      </div>
      {!beaten &&
        (boss?.kind === 'mock' ? (
          <Link to={boss.to} className="px-btn w-[calc(100%-6px)] max-w-none justify-center sm:w-auto sm:max-w-[360px]">
            <span aria-hidden>▶</span> Enter the trial
          </Link>
        ) : here.next ? (
          <ItemLink item={here.next} search={{ from: `col:${here.next.collection}` }} className="px-btn w-[calc(100%-6px)] max-w-none sm:w-auto sm:max-w-[360px]">
            <span aria-hidden>▶</span> Continue: <span className="truncate tracking-normal normal-case">{here.next.title}</span>
          </ItemLink>
        ) : null)}
    </div>
  )
}

export function QuestMap({ quest }: { quest: QuestId }) {
  const state = useQuest(quest)
  return (
    <section id="quest" aria-labelledby={`quest-${quest}`} className="px-box qm-anim mb-12 scroll-mt-16 overflow-hidden" style={{ ['--px-c' as string]: HUD.line }}>
      <Hud quest={quest} state={state} />
      <Objective state={state} />
      <div style={{ borderTop: `3px solid ${HUD.line}` }}>
        <QuestScene quest={quest} state={state} />
      </div>
    </section>
  )
}

// ---------- Today: the party ----------

function Member({ quest }: { quest: QuestId }) {
  const state = useQuest(quest)
  const n = state.stages.length
  const here = hereOf(state)
  const beaten = state.current >= n
  const where = beaten ? 'All classes passed' : `${quest === 'java' ? `Week ${here.def.act + 1}` : `Term ${ROMAN[here.def.act]}`} · Class ${state.current + 1}/${n}`
  return (
    <Link
      to={HUB[quest]}
      hash="quest"
      aria-label={`${state.def.name}, level ${state.level}, ${state.rank}. ${beaten ? 'All classes passed' : `Class ${state.current + 1} of ${n}: ${here.def.title}`}. ${state.cleared} of ${n} passed.`}
      className="px-box qm-anim flex h-[88px] min-w-0 items-center gap-3 p-1 hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#ffd84a]"
      style={{ ['--px-c' as string]: HUD.line, background: HUD.panel }}
    >
      <Portrait quest={quest} state={state} size={80} />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 pr-2" aria-hidden>
        <span className="flex min-w-0 items-center gap-2">
          <CrestIcon quest={quest} p={1} />
          <span className="truncate font-mono text-[13px] font-extrabold uppercase" style={{ color: HUD.text }}>
            {state.def.name}
          </span>
        </span>
        <span className="truncate text-xs" style={{ color: HUD.muted }}>
          <span className="font-mono font-bold" style={{ color: HUD.gold }}>
            LV {state.level}
          </span>{' '}
          · {where}
        </span>
        <span className="flex gap-0.5">
          {state.stages.map((s, i) => (
            <span
              key={i}
              className="h-2 min-w-0 flex-1"
              style={{
                maxWidth: 6,
                background: s.cleared ? '#ffcf5c' : HUD.hi,
                boxShadow: s.cleared ? 'inset 0 1px 0 #fff4c2' : i === state.current ? `inset 0 0 0 1px ${HUD.gold}` : undefined,
              }}
            />
          ))}
        </span>
      </span>
    </Link>
  )
}

export function Party() {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Member quest="dsa" />
      <Member quest="frontend" />
      <Member quest="java" />
    </div>
  )
}
