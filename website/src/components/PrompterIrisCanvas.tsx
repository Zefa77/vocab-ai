import type { RefObject } from 'react'
import { useEffect, useRef } from 'react'

export interface ScrollMotionState {
  raw: number
  lerped: number
  velocity: number
  stageFloat: number
}

export interface PrompterIrisCanvasProps {
  scrollMotionRef: RefObject<ScrollMotionState>
  className?: string
}

interface StrandSeed {
  id: number
  tier: 0 | 1
  ringLayer: 0 | 1 | 2
  baseAngle: number
  bundleRadius: number
  bundleTheta: number
  lengthFactor: number
  widthFactor: number
  curlAmp: number
  phaseOffset: number
  colorTone: number
  tipGlowBias: number
}

interface Vec3 {
  x: number
  y: number
  z: number
}

interface ProjectedStrand {
  sx: Float32Array
  sy: Float32Array
  sw: Float32Array
  zAvg: number
  alpha: number
  bloom: number
  projScaleTip: number
}

interface DustParticle {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  radius: number
  alpha: number
  twinklePhase: number
  twinkleSpeed: number
}

// Optimized counts for silky 60fps on laptops while preserving full lush density
const STRAND_COUNT = 152
const DUST_COUNT = 34
const TICK_COUNT = 28

// Precomputed constant Bernstein & ribbon-profile LUTs (eliminates thousands of pow/sin calls/frame)
const B0W = new Float32Array([1, 0.421875, 0.125, 0.015625, 0])
const B1W = new Float32Array([0, 0.421875, 0.375, 0.140625, 0])
const B2W = new Float32Array([0, 0.140625, 0.375, 0.421875, 0])
const B3W = new Float32Array([0, 0.015625, 0.125, 0.421875, 1])
const PROFILE_A = new Float32Array([1.14, 1.05, 0.92, 0.76, 0.56])
const PROFILE_B = new Float32Array([0.38, 0.78, 1.05, 1.08, 0.9])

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

function smoothstep(e0: number, e1: number, x: number): number {
  const u = clamp01((x - e0) / (e1 - e0))
  return u * u * (3 - 2 * u)
}

function smootherstep(e0: number, e1: number, x: number): number {
  const u = clamp01((x - e0) / (e1 - e0))
  return u * u * u * (u * (u * 6 - 15) + 10)
}

function createStrands(): StrandSeed[] {
  const rand = mulberry32(0x50524f4d)
  const list: StrandSeed[] = []
  for (let i = 0; i < STRAND_COUNT; i++) {
    const tier: 0 | 1 = i < 90 ? 0 : 1
    const ringLayer: 0 | 1 | 2 = (i % 3) as 0 | 1 | 2
    list.push({
      id: i,
      tier,
      ringLayer,
      baseAngle: (i / STRAND_COUNT) * Math.PI * 2 + (rand() - 0.5) * 0.036,
      bundleRadius: Math.sqrt(rand()),
      bundleTheta: rand() * Math.PI * 2,
      lengthFactor: 0.84 + rand() * 0.34,
      widthFactor: tier === 0 ? 0.94 + rand() * 0.56 : 0.48 + rand() * 0.38,
      curlAmp: 0.72 + rand() * 0.56,
      phaseOffset: rand() * Math.PI * 2,
      colorTone: rand(),
      tipGlowBias: 0.5 + rand() * 0.5,
    })
  }
  return list
}

function createDust(): DustParticle[] {
  const rand = mulberry32(0x49524953)
  const list: DustParticle[] = []
  for (let i = 0; i < DUST_COUNT; i++) {
    list.push({
      x: (rand() - 0.5) * 1.12,
      y: (rand() - 0.5) * 1.02,
      z: (rand() - 0.5) * 0.52,
      vx: (rand() - 0.5) * 0.016,
      vy: -0.008 - rand() * 0.018,
      vz: (rand() - 0.5) * 0.01,
      radius: 1.3 + rand() * 2.4,
      alpha: 0.26 + rand() * 0.52,
      twinklePhase: rand() * Math.PI * 2,
      twinkleSpeed: 1.1 + rand() * 2.0,
    })
  }
  return list
}

function createTipGlowSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0.0, 'rgba(255, 253, 236, 0.98)')
    g.addColorStop(0.26, 'rgba(255, 226, 108, 0.72)')
    g.addColorStop(0.58, 'rgba(245, 166, 35, 0.22)')
    g.addColorStop(1.0, 'rgba(245, 166, 35, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  }
  return c
}

function createDustSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 32
  c.height = 32
  const ctx = c.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0.0, 'rgba(255, 246, 198, 0.95)')
    g.addColorStop(0.42, 'rgba(245, 182, 66, 0.4)')
    g.addColorStop(1.0, 'rgba(245, 182, 66, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 32, 32)
  }
  return c
}

function createUnderGlowSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0.0, 'rgba(232, 168, 72, 1)')
    g.addColorStop(0.45, 'rgba(224, 152, 58, 0.34)')
    g.addColorStop(1.0, 'rgba(232, 168, 72, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  }
  return c
}

function createWarmMistSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0.0, 'rgba(255, 244, 222, 0.92)')
    g.addColorStop(0.45, 'rgba(240, 212, 168, 0.38)')
    g.addColorStop(1.0, 'rgba(240, 212, 168, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  }
  return c
}

function createBronzeWashSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0.0, 'rgba(176, 122, 66, 0.55)')
    g.addColorStop(0.5, 'rgba(164, 134, 104, 0.2)')
    g.addColorStop(1.0, 'rgba(164, 134, 104, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  }
  return c
}

function createGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const size = 160
  const tile = document.createElement('canvas')
  tile.width = size
  tile.height = size
  const tctx = tile.getContext('2d')
  if (!tctx) return null

  const img = tctx.createImageData(size, size)
  const data = img.data
  const rand = mulberry32(0x74657874)
  for (let i = 0; i < data.length; i += 4) {
    const v = rand() > 0.5 ? 255 : 24
    data[i] = v
    data[i + 1] = v === 255 ? 250 : 18
    data[i + 2] = v === 255 ? 242 : 12
    data[i + 3] = Math.floor(rand() * 14) // subtle tactile paper-stone grain
  }
  tctx.putImageData(img, 0, 0)
  return ctx.createPattern(tile, 'repeat')
}

function setStateA(s: StrandSeed, time: number, S: number, p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3) {
  const br = s.bundleRadius
  const th0 = s.bundleTheta
  const th3 = th0 + 0.72 + 0.1 * Math.sin(time * 0.85 + s.phaseOffset)
  const rRoot = 0.088 * S * br
  const rMid = 0.145 * S * br
  const rTip = 0.22 * S * br * s.lengthFactor

  p0.x = -0.05 * S + rRoot * Math.cos(th0)
  p0.y = -0.62 * S + rRoot * Math.sin(th0) * 0.34
  p0.z = -0.22 * S + rRoot * Math.sin(th0) * 0.84

  p1.x = 0.04 * S + rMid * Math.cos(th0 + 0.24)
  p1.y = -0.21 * S + rMid * Math.sin(th0 + 0.24) * 0.54
  p1.z = -0.03 * S + rMid * Math.sin(th0 + 0.24) * 0.84

  p2.x = 0.2 * S + rMid * 1.15 * Math.cos(th0 + 0.5)
  p2.y = 0.14 * S + rMid * 1.15 * Math.sin(th0 + 0.5) * 0.64
  p2.z = 0.15 * S + rMid * 1.15 * Math.sin(th0 + 0.5) * 0.74

  p3.x = 0.33 * S + rTip * Math.cos(th3)
  p3.y = 0.39 * S + rTip * Math.sin(th3) * 0.7
  p3.z = 0.26 * S + rTip * Math.sin(th3) * 0.58
}

function setStateB(s: StrandSeed, time: number, S: number, p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3) {
  const rot = time * 0.055
  const th = s.baseAngle + rot
  const breathe = 1 + 0.022 * Math.sin(time * 1.3 + s.phaseOffset + th * 2)
  const rIn = (0.145 + s.ringLayer * 0.018) * S
  const rOut = (0.335 + s.ringLayer * 0.028) * S * s.lengthFactor * breathe
  const zBase = (s.ringLayer - 1) * 0.055 * S
  const c = 0.19 * s.curlAmp

  p0.x = rIn * Math.cos(th)
  p0.y = rIn * Math.sin(th)
  p0.z = zBase - 0.02 * S

  const r1 = lerp(rIn, rOut, 0.34)
  p1.x = r1 * Math.cos(th + c)
  p1.y = r1 * Math.sin(th + c)
  p1.z = zBase + 0.065 * S

  const r2 = lerp(rIn, rOut, 0.72)
  p2.x = r2 * Math.cos(th + c * 0.48)
  p2.y = r2 * Math.sin(th + c * 0.48)
  p2.z = zBase + 0.085 * S

  p3.x = rOut * Math.cos(th + c * 0.12)
  p3.y = rOut * Math.sin(th + c * 0.12)
  p3.z = zBase + 0.015 * S
}

function setStateC(
  s: StrandSeed,
  time: number,
  S: number,
  aspectX: number,
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
) {
  const rot = time * 0.03
  const th = s.baseAngle + rot
  const breathe = 1 + 0.016 * Math.sin(time * 1.1 + s.phaseOffset)
  const rIn = (0.37 + s.ringLayer * 0.014) * S
  const rOut = (0.485 + s.ringLayer * 0.022) * S * s.lengthFactor * breathe
  const zBase = (s.ringLayer - 1) * 0.036 * S
  const c = 0.11 * s.curlAmp

  p0.x = rIn * Math.cos(th) * aspectX
  p0.y = rIn * Math.sin(th)
  p0.z = zBase - 0.015 * S

  const r1 = lerp(rIn, rOut, 0.36)
  p1.x = r1 * Math.cos(th + c) * aspectX
  p1.y = r1 * Math.sin(th + c)
  p1.z = zBase + 0.045 * S

  const r2 = lerp(rIn, rOut, 0.74)
  p2.x = r2 * Math.cos(th + c * 0.45) * aspectX
  p2.y = r2 * Math.sin(th + c * 0.45)
  p2.z = zBase + 0.055 * S

  p3.x = rOut * Math.cos(th + c * 0.1) * aspectX
  p3.y = rOut * Math.sin(th + c * 0.1)
  p3.z = zBase + 0.01 * S
}

function setStateD(s: StrandSeed, time: number, S: number, p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3) {
  const th = s.baseAngle + time * 0.022
  const vernier = s.id % 4 === 0 ? 1.0 : s.id % 2 === 0 ? 0.74 : 0.52
  const pulse = 0.5 + 0.5 * Math.sin(s.baseAngle * 3 - time * 1.6)
  const rIn = 0.255 * S
  const rOut = (0.305 + 0.068 * vernier + 0.012 * pulse) * S
  const zBase = (s.ringLayer - 1) * 0.02 * S
  const c = 0.025

  p0.x = rIn * Math.cos(th)
  p0.y = rIn * Math.sin(th)
  p0.z = zBase

  const r1 = lerp(rIn, rOut, 0.35)
  p1.x = r1 * Math.cos(th + c)
  p1.y = r1 * Math.sin(th + c)
  p1.z = zBase + 0.018 * S

  const r2 = lerp(rIn, rOut, 0.72)
  p2.x = r2 * Math.cos(th + c * 0.5)
  p2.y = r2 * Math.sin(th + c * 0.5)
  p2.z = zBase + 0.022 * S

  p3.x = rOut * Math.cos(th)
  p3.y = rOut * Math.sin(th)
  p3.z = zBase + 0.006 * S
}

function rotateZ(p: Vec3, angle: number) {
  const ca = Math.cos(angle)
  const sa = Math.sin(angle)
  const nx = p.x * ca - p.y * sa
  const ny = p.x * sa + p.y * ca
  p.x = nx
  p.y = ny
}

export function PrompterIrisCanvas({ scrollMotionRef, className = '' }: PrompterIrisCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const strands = createStrands()
    const dust = createDust()
    const tipGlowSprite = createTipGlowSprite()
    const dustSprite = createDustSprite()
    const underGlowSprite = createUnderGlowSprite()
    const warmMistSprite = createWarmMistSprite()
    const bronzeWashSprite = createBronzeWashSprite()
    const grainPattern = createGrainPattern(ctx)

    const shadowCanvas = document.createElement('canvas')
    const sctx = shadowCanvas.getContext('2d')

    const projected: ProjectedStrand[] = Array.from({ length: STRAND_COUNT }, () => ({
      sx: new Float32Array(5),
      sy: new Float32Array(5),
      sw: new Float32Array(5),
      zAvg: 0,
      alpha: 1,
      bloom: 0,
      projScaleTip: 1,
    }))
    const sortIndices = new Uint16Array(STRAND_COUNT)
    for (let i = 0; i < STRAND_COUNT; i++) sortIndices[i] = i

    // Hoisted scratch buffers — ZERO heap allocations inside renderFrame
    const lx = new Float32Array(5)
    const ly = new Float32Array(5)
    const rx = new Float32Array(5)
    const ry = new Float32Array(5)
    const tickX0 = new Float32Array(TICK_COUNT)
    const tickY0 = new Float32Array(TICK_COUNT)
    const tickX1 = new Float32Array(TICK_COUNT)
    const tickY1 = new Float32Array(TICK_COUNT)

    const a0: Vec3 = { x: 0, y: 0, z: 0 }
    const a1: Vec3 = { x: 0, y: 0, z: 0 }
    const a2: Vec3 = { x: 0, y: 0, z: 0 }
    const a3: Vec3 = { x: 0, y: 0, z: 0 }
    const b0: Vec3 = { x: 0, y: 0, z: 0 }
    const b1: Vec3 = { x: 0, y: 0, z: 0 }
    const b2: Vec3 = { x: 0, y: 0, z: 0 }
    const b3: Vec3 = { x: 0, y: 0, z: 0 }
    const p0: Vec3 = { x: 0, y: 0, z: 0 }
    const p1: Vec3 = { x: 0, y: 0, z: 0 }
    const p2: Vec3 = { x: 0, y: 0, z: 0 }
    const p3: Vec3 = { x: 0, y: 0, z: 0 }

    let vw = window.innerWidth
    let vh = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    let backdropGrad: CanvasGradient | null = null

    const ptr = {
      targetX: 0,
      targetY: 0,
      smoothX: 0,
      smoothY: 0,
      screenX: vw * 0.5,
      screenY: vh * 0.5,
      active: false,
      pulse: 0, // 0..1 traveling luminous energy wave triggered on click/interaction
    }

    const rebuildSize = () => {
      vw = window.innerWidth
      vh = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.max(1, Math.round(vw * dpr))
      canvas.height = Math.max(1, Math.round(vh * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      shadowCanvas.width = Math.max(1, Math.ceil(vw * 0.125))
      shadowCanvas.height = Math.max(1, Math.ceil(vh * 0.125))

      const maxR = Math.hypot(vw, vh) * 0.65
      backdropGrad = ctx.createLinearGradient(0, 0, vw, vh)
      backdropGrad.addColorStop(0, '#E4E2DC')
      backdropGrad.addColorStop(0.42, '#D9D8D3')
      backdropGrad.addColorStop(0.76, '#D4CFC6')
      backdropGrad.addColorStop(1, '#C7C1B7')
      void maxR
    }

    rebuildSize()
    window.addEventListener('resize', rebuildSize)

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      ptr.screenX = e.clientX
      ptr.screenY = e.clientY
      ptr.targetX = (e.clientX / Math.max(vw, 1)) * 2 - 1
      ptr.targetY = (e.clientY / Math.max(vh, 1)) * 2 - 1
      ptr.active = true
    }

    const onPointerLeave = () => {
      ptr.targetX = 0
      ptr.targetY = 0
      ptr.active = false
    }

    const onPointerDown = () => {
      if (!reducedMotion) {
        ptr.pulse = 1.0
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)
    window.addEventListener('pointerdown', onPointerDown, { passive: true })

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = reducedMotionQuery.matches
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches
    }
    reducedMotionQuery.addEventListener('change', onMotionChange)

    let rafId = 0
    let lastTime = performance.now()
    let elapsed = 0

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now
      if (!reducedMotion) {
        elapsed += dt
      }

      const t = clamp01(scrollMotionRef.current.lerped)
      const S = Math.min(vw, vh) * (vw < 768 ? 0.88 : 0.96)
      const aspectX = Math.min(1.26, Math.max(1.0, (vw / Math.max(vh, 1)) * 0.78))
      const cx = vw * 0.5
      const cy = vh * 0.5
      const fl = 1.38 * S
      const camZ = 1.72 * S

      const ptrK = reducedMotion ? 0 : 1 - Math.exp(-8 * dt)
      ptr.smoothX += (ptr.targetX - ptr.smoothX) * ptrK
      ptr.smoothY += (ptr.targetY - ptr.smoothY) * ptrK
      if (ptr.pulse > 0.005) {
        ptr.pulse *= Math.exp(-2.6 * dt)
      } else {
        ptr.pulse = 0
      }

      const rotY = reducedMotion ? 0 : ptr.smoothX * 0.2
      const rotX = reducedMotion ? 0 : -ptr.smoothY * 0.15
      const cosY = Math.cos(rotY)
      const sinY = Math.sin(rotY)
      const cosX = Math.cos(rotX)
      const sinX = Math.sin(rotX)

      // 1. Rich warm-stone base gradient + flowing multi-orb atmospheric gradient field
      if (backdropGrad) {
        ctx.fillStyle = backdropGrad
        ctx.fillRect(0, 0, vw, vh)
      }

      // Slowly flowing atmospheric gradient blobs across all 4 stages (zero per-frame gradient alloc)
      const flowA = elapsed * 0.22 + t * 2.4
      const flowB = elapsed * 0.17 - t * 1.9
      const rBig = Math.max(vw, vh) * 0.56

      const orb1X = vw * (0.24 + 0.14 * Math.sin(flowA))
      const orb1Y = vh * (0.26 + 0.12 * Math.cos(flowA * 0.85))
      ctx.globalAlpha = 0.52
      ctx.drawImage(warmMistSprite, orb1X - rBig, orb1Y - rBig, rBig * 2, rBig * 2)

      const orb2X = vw * (0.76 + 0.12 * Math.cos(flowB))
      const orb2Y = vh * (0.68 + 0.14 * Math.sin(flowB * 0.9))
      ctx.globalAlpha = 0.34
      ctx.drawImage(underGlowSprite, orb2X - rBig * 0.85, orb2Y - rBig * 0.85, rBig * 1.7, rBig * 1.7)

      const orb3X = vw * (0.78 + 0.1 * Math.sin(flowB * 0.7 + 1.2))
      const orb3Y = vh * (0.22 + 0.11 * Math.cos(flowA * 0.7))
      ctx.globalAlpha = 0.32
      ctx.drawImage(bronzeWashSprite, orb3X - rBig * 0.78, orb3Y - rBig * 0.78, rBig * 1.56, rBig * 1.56)

      const orb4X = vw * (0.22 + 0.11 * Math.cos(flowA * 0.6 + 2.1))
      const orb4Y = vh * (0.78 + 0.09 * Math.sin(flowB * 0.8))
      ctx.globalAlpha = 0.28
      ctx.drawImage(underGlowSprite, orb4X - rBig * 0.72, orb4Y - rBig * 0.72, rBig * 1.44, rBig * 1.44)

      // Subtle flowing architectural topographic curves in the background (adds depth on every stage)
      ctx.globalAlpha = 0.11
      ctx.strokeStyle = '#6E5032'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let wIdx = 0; wIdx < 4; wIdx++) {
        const yBase = vh * (0.2 + wIdx * 0.21)
        const phase = elapsed * (0.24 + wIdx * 0.04) + wIdx * 1.4 + t * 2.2
        ctx.moveTo(-40, yBase + Math.sin(phase) * 24)
        ctx.bezierCurveTo(
          vw * 0.32,
          yBase + Math.cos(phase * 0.9) * 44,
          vw * 0.68,
          yBase - Math.sin(phase * 0.85) * 44,
          vw + 40,
          yBase + Math.cos(phase) * 26,
        )
      }
      ctx.stroke()

      // Tactile fine architectural grain texture across the whole background
      if (grainPattern) {
        ctx.globalAlpha = 0.9
        ctx.fillStyle = grainPattern
        ctx.fillRect(0, 0, vw, vh)
      }

      // Soft central amber underglow beneath the 3D optical sculpture
      const glowAlpha = 0.24 + 0.1 * Math.sin(t * Math.PI)
      const glowR = S * 0.62
      ctx.globalAlpha = glowAlpha
      ctx.drawImage(underGlowSprite, cx - glowR, cy + S * 0.34 - glowR, glowR * 2, glowR * 2)
      ctx.globalAlpha = 1

      // 2. Evaluate all strands in 3D & project to 2D
      const isStateAWeight = 1 - smoothstep(0.0, 0.28, t)
      const isStateCWeight = smoothstep(0.45, 0.66, t) * (1 - smoothstep(0.75, 0.96, t))
      const dialWeight = smoothstep(0.76, 1.0, t)

      for (let i = 0; i < STRAND_COUNT; i++) {
        const s = strands[i]
        const ps = projected[i]

        let plumeBell = 0
        if (t <= 0.33) {
          const m = smootherstep(0.0, 0.33, t)
          plumeBell = Math.pow(Math.sin(Math.PI * m), 1.35)
          setStateA(s, elapsed, S, a0, a1, a2, a3)
          setStateB(s, elapsed, S, b0, b1, b2, b3)

          p0.x = lerp(a0.x, b0.x, m)
          p0.y = lerp(a0.y, b0.y, m)
          p0.z = lerp(a0.z, b0.z, m)

          p1.x = lerp(a1.x, b1.x, m)
          p1.y = lerp(a1.y, b1.y, m) - 0.21 * S * plumeBell
          p1.z = lerp(a1.z, b1.z, m)

          p2.x = lerp(a2.x, b2.x, m)
          p2.y = lerp(a2.y, b2.y, m) - 0.24 * S * plumeBell
          p2.z = lerp(a2.z, b2.z, m)

          p3.x = lerp(a3.x, b3.x, m)
          p3.y = lerp(a3.y, b3.y, m)
          p3.z = lerp(a3.z, b3.z, m)

          const swirl = (1 - m) * 1.3 * plumeBell * (0.7 + 0.3 * s.curlAmp)
          rotateZ(p1, swirl)
          rotateZ(p2, swirl * 1.15)
          rotateZ(p3, swirl * 0.9)

          const flare = 0.17 * S * plumeBell * (0.8 + 0.35 * s.lengthFactor)
          const fx = Math.cos(s.baseAngle) * flare
          const fy = Math.sin(s.baseAngle) * flare
          const fz = Math.sin(s.baseAngle * 2) * flare * 0.32
          p2.x += fx * 0.6
          p2.y += fy * 0.6
          p2.z += fz * 0.6
          p3.x += fx
          p3.y += fy
          p3.z += fz
        } else if (t <= 0.66) {
          const m = smootherstep(0.33, 0.66, t)
          setStateB(s, elapsed, S, a0, a1, a2, a3)
          setStateC(s, elapsed, S, aspectX, b0, b1, b2, b3)
          p0.x = lerp(a0.x, b0.x, m)
          p0.y = lerp(a0.y, b0.y, m)
          p0.z = lerp(a0.z, b0.z, m)
          p1.x = lerp(a1.x, b1.x, m)
          p1.y = lerp(a1.y, b1.y, m)
          p1.z = lerp(a1.z, b1.z, m)
          p2.x = lerp(a2.x, b2.x, m)
          p2.y = lerp(a2.y, b2.y, m)
          p2.z = lerp(a2.z, b2.z, m)
          p3.x = lerp(a3.x, b3.x, m)
          p3.y = lerp(a3.y, b3.y, m)
          p3.z = lerp(a3.z, b3.z, m)
        } else {
          const m = smootherstep(0.66, 1.0, t)
          setStateC(s, elapsed, S, aspectX, a0, a1, a2, a3)
          setStateD(s, elapsed, S, b0, b1, b2, b3)
          p0.x = lerp(a0.x, b0.x, m)
          p0.y = lerp(a0.y, b0.y, m)
          p0.z = lerp(a0.z, b0.z, m)
          p1.x = lerp(a1.x, b1.x, m)
          p1.y = lerp(a1.y, b1.y, m)
          p1.z = lerp(a1.z, b1.z, m)
          p2.x = lerp(a2.x, b2.x, m)
          p2.y = lerp(a2.y, b2.y, m)
          p2.z = lerp(a2.z, b2.z, m)
          p3.x = lerp(a3.x, b3.x, m)
          p3.y = lerp(a3.y, b3.y, m)
          p3.z = lerp(a3.z, b3.z, m)
        }

        const tx1 = p3.x * cosY + p3.z * sinY
        const tz1 = -p3.x * sinY + p3.z * cosY
        const ty2 = p3.y * cosX - tz1 * sinX
        const tz2 = p3.y * sinX + tz1 * cosX
        const tScale = fl / Math.max(fl * 0.28, camZ - tz2)
        const tipScreenX = cx + tx1 * tScale
        const tipScreenY = cy + ty2 * tScale

        let bloom = 0
        if (ptr.active && !reducedMotion) {
          const dist = Math.hypot(ptr.screenX - tipScreenX, ptr.screenY - tipScreenY)
          const prox = clamp01(1 - dist / (0.24 * S))
          bloom = prox * prox * (3 - 2 * prox)
          if (bloom > 0.01) {
            p3.x += ((ptr.screenX - tipScreenX) / Math.max(tScale, 0.2)) * bloom * 0.14
            p3.y += ((ptr.screenY - tipScreenY) / Math.max(tScale, 0.2)) * bloom * 0.14
            p3.z += bloom * 0.044 * S
          }
        }

        const baseW = S * 0.0098 * s.widthFactor * lerp(1.0, 0.72, isStateCWeight)
        let zSum = 0

        for (let k = 0; k < 5; k++) {
          const b0w = B0W[k]
          const b1w = B1W[k]
          const b2w = B2W[k]
          const b3w = B3W[k]

          const wx = b0w * p0.x + b1w * p1.x + b2w * p2.x + b3w * p3.x
          const wy = b0w * p0.y + b1w * p1.y + b2w * p2.y + b3w * p3.y
          const wz = b0w * p0.z + b1w * p1.z + b2w * p2.z + b3w * p3.z

          const x1 = wx * cosY + wz * sinY
          const z1 = -wx * sinY + wz * cosY
          const y2 = wy * cosX - z1 * sinX
          const z2 = wy * sinX + z1 * cosX

          const scale = fl / Math.max(fl * 0.28, camZ - z2)
          ps.sx[k] = cx + x1 * scale
          ps.sy[k] = cy + y2 * scale
          ps.sw[k] = baseW * lerp(PROFILE_B[k], PROFILE_A[k], isStateAWeight) * scale
          zSum += z2
          if (k === 4) {
            ps.projScaleTip = scale
          }
        }

        ps.zAvg = zSum * 0.2
        ps.bloom = bloom
        const tierAlpha = s.tier === 0 ? 1.0 : lerp(0.28, 0.96, 1 - isStateAWeight)
        ps.alpha = tierAlpha * (1 - 0.16 * plumeBell) * lerp(1.0, 0.78, isStateCWeight)
      }

      // Insertion sort back-to-front (O(N))
      for (let i = 1; i < STRAND_COUNT; i++) {
        const key = sortIndices[i]
        const keyZ = projected[key].zAvg
        let j = i - 1
        while (j >= 0 && projected[sortIndices[j]].zAvg > keyZ) {
          sortIndices[j + 1] = sortIndices[j]
          j--
        }
        sortIndices[j + 1] = key
      }

      // 3. Single-path batched shadow pass on 1/8-res offscreen buffer (fast hardware bilinear)
      if (sctx) {
        sctx.setTransform(1, 0, 0, 1, 0, 0)
        sctx.clearRect(0, 0, shadowCanvas.width, shadowCanvas.height)
        sctx.setTransform(
          shadowCanvas.width / Math.max(vw, 1),
          0,
          0,
          shadowCanvas.height / Math.max(vh, 1),
          0,
          0,
        )
        sctx.lineCap = 'round'
        sctx.strokeStyle = 'rgba(34, 26, 20, 0.14)'
        sctx.lineWidth = Math.max(2, S * 0.017)
        sctx.beginPath()
        for (let i = 0; i < STRAND_COUNT; i++) {
          const idx = sortIndices[i]
          if (strands[idx].tier !== 0) continue
          const ps = projected[idx]
          const shX = 14 + ps.zAvg * 0.08
          const shY = 22 + ps.zAvg * 0.12
          sctx.moveTo(ps.sx[0] + shX, ps.sy[0] + shY)
          sctx.quadraticCurveTo(ps.sx[2] + shX, ps.sy[2] + shY, ps.sx[4] + shX, ps.sy[4] + shY)
        }
        sctx.stroke()

        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'low'
        ctx.drawImage(shadowCanvas, 0, 0, vw, vh)
      }

      // 4. Batched 28 crisp white radial ticks (3 draw calls total)
      const tickAlpha = smoothstep(0.2, 0.33, t)
      if (tickAlpha > 0.01) {
        let rIn = 0.39 * S
        let rOut = 0.455 * S
        let tickAx = 1
        if (t <= 0.66) {
          const m = smootherstep(0.33, 0.66, t)
          rIn = lerp(0.39 * S, 0.505 * S, m)
          rOut = lerp(0.455 * S, 0.55 * S, m)
          tickAx = lerp(1, aspectX, m)
        } else {
          const m = smootherstep(0.66, 1.0, t)
          rIn = lerp(0.505 * S, 0.35 * S, m)
          rOut = lerp(0.55 * S, 0.4 * S, m)
          tickAx = lerp(aspectX, 1, m)
        }

        for (let k = 0; k < TICK_COUNT; k++) {
          const ang = (k / TICK_COUNT) * Math.PI * 2 - Math.PI * 0.5 + elapsed * 0.012
          const rrOut = k % 7 === 0 ? rOut + 0.014 * S : rOut
          const x0 = rIn * Math.cos(ang) * tickAx
          const y0 = rIn * Math.sin(ang)
          const z0 = 0.03 * S
          const x1w = rrOut * Math.cos(ang) * tickAx
          const y1w = rrOut * Math.sin(ang)

          const ax1 = x0 * cosY + z0 * sinY
          const az1 = -x0 * sinY + z0 * cosY
          const ay2 = y0 * cosX - az1 * sinX
          const az2 = y0 * sinX + az1 * cosX
          const s0 = fl / Math.max(fl * 0.28, camZ - az2)
          tickX0[k] = cx + ax1 * s0
          tickY0[k] = cy + ay2 * s0

          const bx1 = x1w * cosY + z0 * sinY
          const bz1 = -x1w * sinY + z0 * cosY
          const by2 = y1w * cosX - bz1 * sinX
          const bz2 = y1w * sinX + bz1 * cosX
          const s1 = fl / Math.max(fl * 0.28, camZ - bz2)
          tickX1[k] = cx + bx1 * s1
          tickY1[k] = cy + by2 * s1
        }

        ctx.lineCap = 'round'
        // Shadow batch
        ctx.globalAlpha = 0.18 * tickAlpha
        ctx.strokeStyle = '#2A2420'
        ctx.lineWidth = 2.6
        ctx.beginPath()
        for (let k = 0; k < TICK_COUNT; k++) {
          ctx.moveTo(tickX0[k] + 3.5, tickY0[k] + 5.5)
          ctx.lineTo(tickX1[k] + 3.5, tickY1[k] + 5.5)
        }
        ctx.stroke()

        // Minor white ticks batch
        ctx.globalAlpha = 0.88 * tickAlpha
        ctx.strokeStyle = '#FFFFFF'
        ctx.lineWidth = 1.05
        ctx.beginPath()
        for (let k = 0; k < TICK_COUNT; k++) {
          if (k % 7 === 0) continue
          ctx.moveTo(tickX0[k], tickY0[k])
          ctx.lineTo(tickX1[k], tickY1[k])
        }
        ctx.stroke()

        // Major white ticks batch
        ctx.lineWidth = 1.6
        ctx.beginPath()
        for (let k = 0; k < TICK_COUNT; k += 7) {
          ctx.moveTo(tickX0[k], tickY0[k])
          ctx.lineTo(tickX1[k], tickY1[k])
        }
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      if (dialWeight > 0.02) {
        ctx.globalAlpha = 0.22 * dialWeight
        ctx.strokeStyle = '#261B12'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(cx, cy, 0.242 * S, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      // 5. Zero-gradient flat-palette multi-segment tapered ribbons (6x-10x faster than per-strand gradients)
      for (let i = 0; i < STRAND_COUNT; i++) {
        const idx = sortIndices[i]
        const s = strands[idx]
        const ps = projected[idx]
        if (ps.alpha < 0.03) continue

        const sx = ps.sx
        const sy = ps.sy
        const sw = ps.sw

        for (let k = 0; k < 5; k++) {
          const prev = k === 0 ? 0 : k - 1
          const next = k === 4 ? 4 : k + 1
          let dx = sx[next] - sx[prev]
          let dy = sy[next] - sy[prev]
          const len = Math.hypot(dx, dy) || 1
          dx /= len
          dy /= len
          const nx = -dy
          const ny = dx
          const w = sw[k]
          lx[k] = sx[k] + nx * w
          ly[k] = sy[k] + ny * w
          rx[k] = sx[k] - nx * w
          ry[k] = sy[k] - ny * w
        }

        const isDial = dialWeight > 0.5
        const rootColor = isDial ? '#2A221C' : ps.zAvg < 0 ? '#1E140D' : '#2B1E14'
        const midColor = isDial
          ? s.colorTone > 0.5
            ? '#B87624'
            : '#524031'
          : s.colorTone > 0.52
            ? '#BC7D28'
            : '#CC6F1A'
        const goldColor = isDial ? '#E89B24' : '#F5A623'
        const tipColor = isDial
          ? '#FFF1BA'
          : s.tier === 1 && isStateAWeight < 0.4
            ? '#FFF7E2'
            : '#FFE37A'

        // Full warm-copper body
        ctx.globalAlpha = ps.alpha
        ctx.fillStyle = midColor
        ctx.beginPath()
        ctx.moveTo(lx[0], ly[0])
        ctx.lineTo(lx[1], ly[1])
        ctx.lineTo(lx[2], ly[2])
        ctx.lineTo(lx[3], ly[3])
        ctx.lineTo(lx[4], ly[4])
        ctx.lineTo(rx[4], ry[4])
        ctx.lineTo(rx[3], ry[3])
        ctx.lineTo(rx[2], ry[2])
        ctx.lineTo(rx[1], ry[1])
        ctx.lineTo(rx[0], ry[0])
        ctx.closePath()
        ctx.fill()

        // Dark espresso root segment (0 -> 2)
        ctx.fillStyle = rootColor
        ctx.beginPath()
        ctx.moveTo(lx[0], ly[0])
        ctx.lineTo(lx[1], ly[1])
        ctx.lineTo(sx[2], sy[2])
        ctx.lineTo(rx[1], ry[1])
        ctx.lineTo(rx[0], ry[0])
        ctx.closePath()
        ctx.fill()

        // Luminous amber-gold outer segment (2 -> 4)
        ctx.fillStyle = goldColor
        ctx.beginPath()
        ctx.moveTo(lx[2], ly[2])
        ctx.lineTo(lx[3], ly[3])
        ctx.lineTo(lx[4], ly[4])
        ctx.lineTo(rx[4], ry[4])
        ctx.lineTo(rx[3], ry[3])
        ctx.lineTo(rx[2], ry[2])
        ctx.closePath()
        ctx.fill()

        // Bright golden tip cap (3 -> 4)
        ctx.fillStyle = tipColor
        ctx.beginPath()
        ctx.moveTo(lx[3], ly[3])
        ctx.lineTo(lx[4], ly[4])
        ctx.lineTo(rx[4], ry[4])
        ctx.lineTo(rx[3], ry[3])
        ctx.closePath()
        ctx.fill()

        // Foreground specular ridge (constant color, zero string alloc)
        if (s.tier === 0 && ps.zAvg > -0.04 * S) {
          ctx.globalAlpha = ps.alpha * (0.28 + 0.34 * ps.bloom)
          ctx.strokeStyle = '#FFF8E0'
          ctx.lineWidth = 0.85
          ctx.beginPath()
          ctx.moveTo(lerp(sx[0], lx[0], 0.45), lerp(sy[0], ly[0], 0.45))
          ctx.quadraticCurveTo(lerp(sx[2], lx[2], 0.45), lerp(sy[2], ly[2], 0.45), sx[4], sy[4])
          ctx.stroke()
        }

        // Luminous golden tip glow sprite (surges gently on click/interaction pulse + hover)
        const pulseWave = ptr.pulse * (0.5 + 0.5 * Math.sin(s.baseAngle * 3 + elapsed * 10))
        const tipSize =
          (7.5 + 10.5 * s.tipGlowBias) *
          ps.projScaleTip *
          (1 + 0.85 * ps.bloom + 0.65 * pulseWave) *
          lerp(0.72, 1.18, isStateAWeight)
        ctx.globalAlpha = clamp01(
          ps.alpha * (0.5 + 0.42 * ps.bloom + 0.35 * pulseWave + 0.25 * isStateAWeight),
        )
        ctx.drawImage(tipGlowSprite, sx[4] - tipSize, sy[4] - tipSize, tipSize * 2, tipSize * 2)
      }

      // 6. Floating golden dust particles
      for (let i = 0; i < DUST_COUNT; i++) {
        const d = dust[i]
        if (!reducedMotion) {
          d.x += d.vx * dt
          d.y += d.vy * dt
          if (d.y < -0.58) d.y = 0.58
          if (d.x < -0.62) d.x = 0.62
          if (d.x > 0.62) d.x = -0.62
        }
        const wx = d.x * S
        const wy = d.y * S
        const wz = d.z * S
        const x1 = wx * cosY + wz * sinY
        const z1 = -wx * sinY + wz * cosY
        const y2 = wy * cosX - z1 * sinX
        const z2 = wy * sinX + z1 * cosX
        const sc = fl / Math.max(fl * 0.28, camZ - z2)
        const px = cx + x1 * sc
        const py = cy + y2 * sc
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * d.twinkleSpeed + d.twinklePhase)
        const r = d.radius * sc * 2.1
        ctx.globalAlpha = d.alpha * twinkle * (0.65 + 0.35 * isStateAWeight)
        ctx.drawImage(dustSprite, px - r, py - r, r * 2, r * 2)
      }

      ctx.globalAlpha = 1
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
      if (document.hidden) {
        stopLoop()
      } else {
        startLoop()
      }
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
      reducedMotionQuery.removeEventListener('change', onMotionChange)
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
