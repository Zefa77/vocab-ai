import type { RefObject } from 'react'
import { useEffect, useRef } from 'react'

export interface ScrollMotionState {
  raw: number
  lerped: number
  velocity: number
  stageFloat: number
}

export interface PrompterHologramCanvasProps {
  scrollMotionRef: RefObject<ScrollMotionState>
  pulseNonce?: number
  className?: string
}

interface HoloParticle {
  // Stage A: Poised 3D Faceted Prism Crystal + Orbiting Ring
  ax: number
  ay: number
  az: number
  // Stage B: Expanded volumetric crystal + lifted orbital lattice
  bx: number
  by: number
  bz: number
  // Stage C: Wide framing halo ring behind live sharpener
  cx: number
  cy: number
  cz: number
  // Stage D: Precision upright crystal dial
  dx: number
  dy: number
  dz: number
  // Live interpolated 3D position
  x: number
  y: number
  z: number
  // Screen-space splash/gather displacement
  ox: number
  oy: number
  vx: number
  vy: number
  lum: number
  size: number
  isRing: boolean
  phase: number
}

const PARTICLE_COUNT = 2400

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function smootherstep(e0: number, e1: number, x: number): number {
  const u = clamp01((x - e0) / (e1 - e0))
  return u * u * u * (u * (u * 6 - 15) + 10)
}

function createCrystalParticles(): HoloParticle[] {
  const rand = mulberry32(0x071b24)
  const list: HoloParticle[] = []

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const isRing = i >= PARTICLE_COUNT * 0.78
    let ax = 0
    let ay = 0
    let az = 0
    let lum = 0.5

    if (!isRing) {
      // 3D Faceted Octahedron Crystal: |x|/0.72 + |y|/1.04 + |z|/0.72 = 1
      const u = rand()
      const v = rand() * (1 - u)
      const w = 1 - u - v
      const sx = rand() < 0.5 ? -1 : 1
      const sy = rand() < 0.5 ? -1 : 1
      const sz = rand() < 0.5 ? -1 : 1
      // 34% biased directly along the razor-sharp crystal edges for unmistakable silhouette
      const isEdge = rand() < 0.34
      let a = u
      let b = v
      let c = w
      if (isEdge) {
        const edgePick = rand()
        if (edgePick < 0.33) {
          a = 0
          b = u
          c = 1 - u
        } else if (edgePick < 0.66) {
          b = 0
          a = u
          c = 1 - u
        } else {
          c = 0
          a = u
          b = 1 - u
        }
      }
      ax = sx * a * 0.72
      ay = sy * b * 1.04
      az = sz * c * 0.72
      lum = isEdge ? 0.96 : 0.32 + 0.55 * (1 - Math.abs(ax * 0.45 + az * 0.45))
    } else {
      // Orbiting precision equatorial ring around the crystal
      const ang = rand() * Math.PI * 2
      const rr = 1.02 + (rand() - 0.5) * 0.06
      ax = Math.cos(ang) * rr
      ay = Math.sin(ang) * rr * 0.26
      az = Math.sin(ang) * rr * 0.88
      lum = 0.82
    }

    // Stage B: Expanded volumetric crystal (outer shell separates slightly for internal inspection)
    const expand = isRing ? 1.24 : 1.16
    const bx = ax * expand
    const by = ay * (isRing ? 1.38 : 1.12)
    const bz = az * expand

    // Stage C: Wide calm framing halo ring behind the live prompt sharpener card
    const haloAng = (i / PARTICLE_COUNT) * Math.PI * 2 + (rand() - 0.5) * 0.14
    const haloR = (isRing ? 1.56 : 1.34) + (rand() - 0.5) * 0.14
    const cx = Math.cos(haloAng) * haloR * 1.18
    const cy = Math.sin(haloAng) * haloR * 0.88
    const cz = (rand() - 0.5) * 0.32

    // Stage D: Poised precision crystal dial behind local setup
    const dx = ax * 1.08
    const dy = ay * 1.08
    const dz = az * 1.08

    list.push({
      ax,
      ay,
      az,
      bx,
      by,
      bz,
      cx,
      cy,
      cz,
      dx,
      dy,
      dz,
      x: ax,
      y: ay,
      z: az,
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
      lum,
      size: rand() < 0.15 ? 2.0 : 1.25,
      isRing,
      phase: rand() * Math.PI * 2,
    })
  }

  return list
}

function createCyanGlowSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0.0, 'rgba(34, 211, 238, 0.42)')
    g.addColorStop(0.45, 'rgba(14, 106, 133, 0.16)')
    g.addColorStop(1.0, 'rgba(7, 27, 36, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  }
  return c
}

const CONSTELLATION_NODES = [
  { x: -0.95, y: -0.68, z: 0.25, label: '-0.95 +0.68' },
  { x: 0.98, y: -0.45, z: -0.2, label: '+0.98 -0.45' },
  { x: 0.86, y: 0.66, z: 0.3, label: '+0.86 +0.66' },
  { x: -0.82, y: 0.62, z: -0.28, label: '-0.82 +0.62' },
] as const

export function PrompterHologramCanvas({
  scrollMotionRef,
  pulseNonce = 0,
  className = '',
}: PrompterHologramCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const scatterTriggerRef = useRef(0)

  useEffect(() => {
    if (pulseNonce > 0) {
      scatterTriggerRef.current = 1.0
    }
  }, [pulseNonce])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const particles = createCrystalParticles()
    const glowSprite = createCyanGlowSprite()

    let vw = window.innerWidth
    let vh = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5)

    const mouse = {
      x: -999,
      y: -999,
      vx: 0,
      vy: 0,
      nx: 0,
      ny: 0,
      active: false,
    }

    const rebuildSize = () => {
      vw = window.innerWidth
      vh = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.max(1, Math.round(vw * dpr))
      canvas.height = Math.max(1, Math.round(vh * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#071B24'
      ctx.fillRect(0, 0, vw, vh)
    }

    rebuildSize()
    window.addEventListener('resize', rebuildSize)

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      mouse.vx = e.clientX - mouse.x
      mouse.vy = e.clientY - mouse.y
      mouse.x = e.clientX
      mouse.y = e.clientY
      mouse.nx = (e.clientX / Math.max(vw, 1)) * 2 - 1
      mouse.ny = (e.clientY / Math.max(vh, 1)) * 2 - 1
      mouse.active = true
    }

    const onPointerLeave = () => {
      mouse.active = false
      mouse.nx = 0
      mouse.ny = 0
    }

    const onPointerDown = () => {
      scatterTriggerRef.current = 0.85
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)
    window.addEventListener('pointerdown', onPointerDown, { passive: true })

    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = reducedQuery.matches
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches
    }
    reducedQuery.addEventListener('change', onMotionChange)

    let rafId = 0
    let lastTime = performance.now()
    let elapsed = 0
    let rotY = 0
    let rotX = 0.22

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now
      if (!reducedMotion) {
        elapsed += dt
      }

      const t = clamp01(scrollMotionRef.current.lerped)
      const S = Math.min(vw, vh) * (vw < 768 ? 0.33 : 0.34)
      const cx = vw * 0.5
      const cy = vh * 0.5

      // Silky dust trail persistence on #071B24
      ctx.fillStyle = reducedMotion ? '#071B24' : 'rgba(7, 27, 36, 0.36)'
      ctx.fillRect(0, 0, vw, vh)

      // Flowing deep-cyan volumetric glow behind the crystal
      const flowX = cx + Math.sin(elapsed * 0.32 + t * 2) * vw * 0.08
      const flowY = cy + Math.cos(elapsed * 0.26 - t * 1.5) * vh * 0.06
      const glowR = Math.min(vw, vh) * 0.62
      ctx.globalAlpha = 0.68
      ctx.drawImage(glowSprite, flowX - glowR, flowY - glowR, glowR * 2, glowR * 2)
      ctx.globalAlpha = 1

      // Smooth 3D rotation + pointer parallax + scroll spin
      const targetRotY = elapsed * 0.38 + t * Math.PI * 1.65 + (reducedMotion ? 0 : mouse.nx * 0.45)
      const targetRotX = 0.2 + Math.sin(elapsed * 0.35) * 0.12 - (reducedMotion ? 0 : mouse.ny * 0.3)
      const rotK = reducedMotion ? 1 : 1 - Math.exp(-7 * dt)
      rotY += (targetRotY - rotY) * rotK
      rotX += (targetRotX - rotX) * rotK

      const cosY = Math.cos(rotY)
      const sinY = Math.sin(rotY)
      const cosX = Math.cos(rotX)
      const sinX = Math.sin(rotX)

      // Consume one-shot scatter impulse (e.g. clicking or switching modes)
      const scatterImpulse = scatterTriggerRef.current
      if (scatterImpulse > 0) {
        scatterTriggerRef.current = 0
      }

      // Draw delicate wireframe constellation links & [ ] coordinate reticles (Stages A & B)
      const constellationAlpha = 1 - smootherstep(0.45, 0.64, t)
      if (constellationAlpha > 0.02) {
        ctx.font = '10px "JetBrains Mono", ui-monospace, monospace'
        ctx.lineWidth = 0.85
        for (let k = 0; k < CONSTELLATION_NODES.length; k++) {
          const nd = CONSTELLATION_NODES[k]
          const x1 = nd.x * cosY + nd.z * sinY
          const z1 = -nd.x * sinY + nd.z * cosY
          const y2 = nd.y * cosX - z1 * sinX
          const z2 = nd.y * sinX + z1 * cosX
          const persp = 2.8 / Math.max(1.2, 3.2 - z2)
          const sx = cx + x1 * S * persp
          const sy = cy + y2 * S * persp

          ctx.globalAlpha = 0.2 * constellationAlpha
          ctx.strokeStyle = '#67E8F9'
          ctx.beginPath()
          ctx.moveTo(cx, cy)
          ctx.lineTo(sx, sy)
          ctx.stroke()

          ctx.globalAlpha = 0.5 * constellationAlpha
          ctx.strokeStyle = '#CFFAFE'
          ctx.strokeRect(sx - 3.5, sy - 3.5, 7, 7)

          ctx.globalAlpha = 0.56 * constellationAlpha
          ctx.fillStyle = '#8BE9F7'
          ctx.fillText(nd.label, sx + 8, sy + 3)
        }
        ctx.globalAlpha = 1
      }

      // Horizontal scan plane position in Stage B (resembles the reel's SCAN edge highlight)
      const scanWeight = smootherstep(0.16, 0.33, t) * (1 - smootherstep(0.45, 0.62, t))
      const scanY = Math.sin(elapsed * 1.4) * 1.05

      // Update & draw 2,400 volumetric dust hologram particles
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles[i]

        // Target 3D coordinates blended across 4 scroll stages
        let tx = p.ax
        let ty = p.ay
        let tz = p.az
        if (t <= 0.33) {
          const m = smootherstep(0.0, 0.33, t)
          tx = lerp(p.ax, p.bx, m)
          ty = lerp(p.ay, p.by, m)
          tz = lerp(p.az, p.bz, m)
        } else if (t <= 0.66) {
          const m = smootherstep(0.33, 0.66, t)
          tx = lerp(p.bx, p.cx, m)
          ty = lerp(p.by, p.cy, m)
          tz = lerp(p.bz, p.cz, m)
        } else {
          const m = smootherstep(0.66, 1.0, t)
          tx = lerp(p.cx, p.dx, m)
          ty = lerp(p.cy, p.dy, m)
          tz = lerp(p.cz, p.dz, m)
        }

        const morphK = reducedMotion ? 1 : 0.11
        p.x += (tx - p.x) * morphK
        p.y += (ty - p.y) * morphK
        p.z += (tz - p.z) * morphK

        // 3D rotation & perspective projection
        const x1 = p.x * cosY + p.z * sinY
        const z1 = -p.x * sinY + p.z * cosY
        const y2 = p.y * cosX - z1 * sinX
        const z2 = p.y * sinX + z1 * cosX

        const persp = 2.8 / Math.max(1.2, 3.2 - z2)
        const baseX = cx + x1 * S * persp
        const baseY = cy + y2 * S * persp

        // Trigger crisp scatter impulse when clicking or switching modes
        if (scatterImpulse > 0 && !reducedMotion) {
          const ang = p.phase + elapsed
          const burst = (2.4 + 3.6 * p.lum) * scatterImpulse
          p.vx += Math.cos(ang) * burst
          p.vy += Math.sin(ang) * burst
        }

        // Cursor SPLASH + wake physics (only when pointer is active)
        if (mouse.active && !reducedMotion) {
          const curX = baseX + p.ox
          const curY = baseY + p.oy
          const dx = curX - mouse.x
          const dy = curY - mouse.y
          const d2 = dx * dx + dy * dy
          if (d2 < 5600 && d2 > 1) {
            const d = Math.sqrt(d2)
            const f = (1 - d / 75) * 6.2
            p.vx += (dx / d) * f + mouse.vx * 0.22
            p.vy += (dy / d) * f + mouse.vy * 0.22
          }
        }

        // Spring GATHER force back to razor-sharp crystal silhouette
        if (!reducedMotion) {
          p.vx += -p.ox * 0.072
          p.vy += -p.oy * 0.072
          p.vx *= 0.84
          p.vy *= 0.84
          p.ox += p.vx
          p.oy += p.vy
        } else {
          p.ox = 0
          p.oy = 0
        }

        const sx = baseX + p.ox
        const sy = baseY + p.oy

        // Volumetric depth shading + Stage B edge-scan highlight
        const depthNorm = clamp01((z2 + 1.15) / 2.3)
        const scanHit =
          scanWeight > 0.05 && Math.abs(p.y - scanY) < 0.09 ? 0.45 * scanWeight : 0
        const b = depthNorm * 0.62 + p.lum * 0.38 + scanHit

        if (b > 0.84) {
          ctx.fillStyle = '#E6FDFF'
        } else if (b > 0.6) {
          ctx.fillStyle = '#38D9F0'
        } else if (b > 0.38) {
          ctx.fillStyle = '#1389A8'
        } else {
          ctx.fillStyle = '#0A485E'
        }

        const sz = p.size * (0.72 + depthNorm * 0.48)
        ctx.fillRect(sx, sy, sz, sz)
      }

      rafId = requestAnimationFrame(renderFrame)
    }

    const startLoop = () => {
      if (rafId !== 0) return
      lastTime = performance.now()
      rafId = requestAnimationFrame(renderFrame)
    }

    const stopLoop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
    }

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop()
      else startLoop()
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    startLoop()

    return () => {
      stopLoop()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('resize', rebuildSize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('pointerdown', onPointerDown)
      reducedQuery.removeEventListener('change', onMotionChange)
    }
  }, [scrollMotionRef])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 w-full h-full pointer-events-none ${className}`}
    />
  )
}
