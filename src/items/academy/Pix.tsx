import type { CSSProperties } from 'react'
import { DIGITS, type Pal } from './art'

interface Run {
  x: number
  y: number
  w: number
  c: string
}

const cache = new WeakMap<string[], WeakMap<Pal, Run[]>>()

// One rect per horizontal run of the same colour: a 16×16 hero is ~70 rects.
export function runs(grid: string[], pal: Pal): Run[] {
  let byPal = cache.get(grid)
  if (!byPal) cache.set(grid, (byPal = new WeakMap()))
  const hit = byPal.get(pal)
  if (hit) return hit
  const w = grid[0].length
  const out: Run[] = []
  grid.forEach((row, y) => {
    let x = 0
    while (x < w) {
      const ch = row[x]
      let e = x
      while (e + 1 < w && row[e + 1] === ch) e++
      const c = pal[ch]
      if (ch !== '.' && c && c !== '#00000000') out.push({ x, y, w: e - x + 1, c })
      x = e + 1
    }
  })
  byPal.set(pal, out)
  return out
}

// CSS variables only work through style, not presentation attributes.
export const paint = (c: string): { fill?: string; style?: CSSProperties } => (c.startsWith('var(') ? { style: { fill: c } } : { fill: c })

export const frame = (a: string[], b?: Record<string, string>) => (b ? a.map((row, i) => b[String(i)] ?? row) : a)

export function PixG({ grid, pal, x = 0, y = 0, p = 3, flip = false, className }: { grid: string[]; pal: Pal; x?: number; y?: number; p?: number; flip?: boolean; className?: string }) {
  const w = grid[0].length
  return (
    <g className={className}>
      {runs(grid, pal).map((r, i) => (
        <rect key={i} x={x + (flip ? w - r.x - r.w : r.x) * p} y={y + r.y * p} width={r.w * p} height={p} {...paint(r.c)} />
      ))}
    </g>
  )
}

// A standalone sprite. With `b`, both frames render and CSS swaps them.
export function Pix({ grid, pal, p = 3, flip, b, className, style }: { grid: string[]; pal: Pal; p?: number; flip?: boolean; b?: string[]; className?: string; style?: CSSProperties }) {
  const w = grid[0].length * p
  const h = grid.length * p
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden className={className} style={style}>
      {b ? (
        <>
          <PixG grid={grid} pal={pal} p={p} flip={flip} className="qm-fa" />
          <PixG grid={b} pal={pal} p={p} flip={flip} className="qm-fb" />
        </>
      ) : (
        <PixG grid={grid} pal={pal} p={p} flip={flip} />
      )}
    </svg>
  )
}

// Pixel text from the 3×5 glyph set (digits, L, V, x, /).
export function PixText({ text, color, p = 3, className }: { text: string; color: string; p?: number; className?: string }) {
  const chars = [...text].filter((c) => DIGITS[c])
  const w = Math.max(1, chars.length * 4 - 1) * p
  return (
    <svg width={w} height={5 * p} viewBox={`0 0 ${w} ${5 * p}`} shapeRendering="crispEdges" aria-hidden className={className}>
      {chars.map((c, i) => (
        <PixG key={i} grid={DIGITS[c]} pal={{ n: color }} x={i * 4 * p} p={p} />
      ))}
    </svg>
  )
}
