// A burst of the board's squares (solved ink, highlighter, open outline)
// when something worth celebrating happens: an accepted solution, a met
// daily goal, a level, a finished deck. Drawn on a throwaway canvas; nothing
// runs when motion is off (reduced motion or the Calm setting).
import { useEffect, useRef, useState } from 'react'
import { motionAllowed } from './appearance'

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rot: number
  vr: number
  kind: 0 | 1 | 2 // ink square, highlighter square, outline square
}

// Resolves a CSS colour token (they're light-dark() expressions) to a value
// the canvas understands.
function tokenColor(token: string) {
  const probe = document.createElement('span')
  probe.style.color = `var(${token})`
  probe.style.display = 'none'
  document.body.appendChild(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

export function celebrate({ big = false, from }: { big?: boolean; from?: Element | null } = {}) {
  if (!motionAllowed()) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:70'
  canvas.width = innerWidth * dpr
  canvas.height = innerHeight * dpr
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    canvas.remove()
    return
  }
  ctx.scale(dpr, dpr)

  const colors = [tokenColor('--accent'), tokenColor('--mark'), tokenColor('--rule-strong')]
  const rect = from?.getBoundingClientRect()
  const ox = rect ? rect.left + rect.width / 2 : innerWidth / 2
  const oy = rect ? rect.top + rect.height / 2 : innerHeight * 0.75
  const count = big ? 96 : 40
  const pieces: Piece[] = Array.from({ length: count }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * (big ? 2.2 : 1.6)
    const speed = (big ? 9 : 6.5) * (0.55 + Math.random() * 0.65)
    return {
      x: ox + (Math.random() - 0.5) * (rect ? rect.width * 0.5 : 60),
      y: oy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * (big ? 8 : 6),
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      kind: (Math.random() < 0.5 ? 0 : Math.random() < 0.65 ? 1 : 2) as Piece['kind'],
    }
  })

  const life = big ? 1700 : 1200
  const start = performance.now()
  let last = start
  const frame = (now: number) => {
    const t = now - start
    const dt = Math.min(32, now - last) / 16.67
    last = now
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    const fade = t > life * 0.65 ? 1 - (t - life * 0.65) / (life * 0.35) : 1
    ctx.globalAlpha = Math.max(0, fade)
    for (const p of pieces) {
      p.vy += 0.22 * dt
      p.vx *= 0.985
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.rot += p.vr * dt
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      const r = p.size * 0.22
      ctx.beginPath()
      ctx.roundRect(-p.size / 2, -p.size / 2, p.size, p.size, r)
      if (p.kind === 2) {
        ctx.lineWidth = 1.6
        ctx.strokeStyle = colors[2]
        ctx.stroke()
      } else {
        ctx.fillStyle = colors[p.kind]
        ctx.fill()
      }
      ctx.restore()
    }
    if (t < life) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}

// A number that counts up to its new value (instantly when motion is off).
export function useCountUp(target: number, ms = 600): number {
  const [shown, setShown] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    const start = from.current
    if (start === target || !motionAllowed()) {
      from.current = target
      setShown(target)
      return
    }
    const t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / ms)
      const eased = 1 - Math.pow(1 - k, 3)
      setShown(Math.round(start + (target - start) * eased))
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return shown
}
