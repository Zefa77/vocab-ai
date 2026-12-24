import { LOGO_CARET, LOGO_PATH } from '@/components/Logo'

export type ShapeId = 'logo' | 'lock' | 'orb' | 'modes'

const S = 240

/** Rasterises a 2D drawing, then samples a thick 3D "extrusion" of it as points. */
function sampleCanvas(draw: (ctx: CanvasRenderingContext2D) => void, count: number, depth: number, scale: number) {
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'
  ctx.strokeStyle = '#fff'
  draw(ctx)
  const data = ctx.getImageData(0, 0, S, S).data
  const filled: number[] = []
  const edges: number[] = []
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < S && y < S && data[(y * S + x) * 4 + 3] > 128
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (!on(x, y)) continue
      filled.push(x, y)
      if (!on(x + 1, y) || !on(x - 1, y) || !on(x, y + 1) || !on(x, y - 1)) edges.push(x, y)
    }
  }
  const out = new Float32Array(count * 3)
  const nf = filled.length / 2
  const ne = edges.length / 2
  for (let i = 0; i < count; i++) {
    const r1 = Math.random()
    let px: number, py: number, z: number
    if (r1 < 0.36 && ne > 0) {
      const k = Math.floor(Math.random() * ne) * 2
      px = edges[k]
      py = edges[k + 1]
      z = (Math.random() - 0.5) * depth // side walls
    } else {
      const k = Math.floor(Math.random() * nf) * 2
      px = filled[k]
      py = filled[k + 1]
      const front = Math.random() < 0.62 ? 1 : -1
      z = front * (depth / 2) * (0.82 + Math.random() * 0.18)
    }
    out[i * 3] = (px / S - 0.5) * scale + (Math.random() - 0.5) * 0.02
    out[i * 3 + 1] = -(py / S - 0.5) * scale + (Math.random() - 0.5) * 0.02
    out[i * 3 + 2] = z
  }
  return out
}

function logo(count: number) {
  return sampleCanvas(
    (ctx) => {
      ctx.save()
      ctx.translate(S * 0.06, S * 0.04)
      ctx.scale((S * 0.88) / 100, (S * 0.88) / 100)
      ctx.fill(new Path2D(LOGO_PATH), 'evenodd')
      ctx.fill(new Path2D(LOGO_CARET))
      ctx.restore()
    },
    count,
    0.55,
    3.1,
  )
}

function lock(count: number) {
  return sampleCanvas(
    (ctx) => {
      // shackle
      ctx.lineWidth = S * 0.085
      ctx.beginPath()
      ctx.arc(S * 0.5, S * 0.4, S * 0.17, Math.PI, 0)
      ctx.lineTo(S * 0.67, S * 0.5)
      ctx.moveTo(S * 0.33, S * 0.4)
      ctx.lineTo(S * 0.33, S * 0.5)
      ctx.stroke()
      // body
      const body = new Path2D()
      body.roundRect(S * 0.2, S * 0.47, S * 0.6, S * 0.45, S * 0.06)
      // keyhole
      body.arc(S * 0.5, S * 0.64, S * 0.05, 0, Math.PI * 2)
      body.rect(S * 0.475, S * 0.66, S * 0.05, S * 0.12)
      ctx.fill(body, 'evenodd')
    },
    count,
    0.5,
    3.0,
  )
}

function modes(count: number) {
  // 8 rounded spokes = 8 modes radiating from one core
  return sampleCanvas(
    (ctx) => {
      ctx.translate(S / 2, S / 2)
      ctx.lineCap = 'round'
      ctx.lineWidth = S * 0.07
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * S * 0.16, Math.sin(a) * S * 0.16)
        ctx.lineTo(Math.cos(a) * S * 0.42, Math.sin(a) * S * 0.42)
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.arc(0, 0, S * 0.1, 0, Math.PI * 2)
      ctx.fill()
    },
    count,
    0.45,
    3.0,
  )
}

function orb(count: number) {
  const out = new Float32Array(count * 3)
  const R = 1.25
  const sphereCount = Math.floor(count * 0.7)
  for (let i = 0; i < count; i++) {
    let x: number, y: number, z: number
    if (i < sphereCount) {
      // fibonacci sphere, slightly clustered to read as "continents" of words
      const t = (i + 0.5) / sphereCount
      const phi = Math.acos(1 - 2 * t)
      const theta = Math.PI * (1 + Math.sqrt(5)) * i
      const n = 0.5 + 0.5 * Math.sin(theta * 0.9) * Math.cos(phi * 3.1)
      const r = R * (n > 0.55 ? 1 : 0.985) + (Math.random() - 0.5) * 0.02
      x = r * Math.cos(theta) * Math.sin(phi)
      y = r * Math.cos(phi)
      z = r * Math.sin(theta) * Math.sin(phi)
      if (n < 0.42 && Math.random() < 0.7) {
        // thin out "oceans"
        x *= 0.2
        y *= 0.2
        z *= 0.2
      }
    } else {
      // two orbit rings
      const ring = i % 2
      const a = Math.random() * Math.PI * 2
      const rr = R * (1.32 + Math.random() * 0.04)
      const tilt = ring ? 0.5 : -0.9
      const lx = Math.cos(a) * rr
      const ly = (Math.random() - 0.5) * 0.03
      const lz = Math.sin(a) * rr
      x = lx
      y = ly * Math.cos(tilt) - lz * Math.sin(tilt)
      z = ly * Math.sin(tilt) + lz * Math.cos(tilt)
      const rot = ring ? 0.6 : -0.3
      const nx = x * Math.cos(rot) - y * Math.sin(rot)
      const ny = x * Math.sin(rot) + y * Math.cos(rot)
      x = nx
      y = ny
    }
    out[i * 3] = x
    out[i * 3 + 1] = y
    out[i * 3 + 2] = z
  }
  return out
}

export function buildShapes(count: number): Record<ShapeId, Float32Array> {
  return { logo: logo(count), lock: lock(count), orb: orb(count), modes: modes(count) }
}
