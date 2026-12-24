import * as THREE from 'three'
import { buildShapes, type ShapeId } from './shapes'

/** Where things sit inside atrium-hero.jpg (normalised image coords). */
const IMG_W = 1344
const IMG_H = 756
const CEILING = { cx: 0.5, cy: 0.093, rx: 0.165, ry: 0.07 }
const PEDESTAL = { cy: 0.86, rx: 0.13 }

export interface EngineOptions {
  canvas: HTMLCanvasElement
  reducedMotion: boolean
  onHoverLogo?: (hovering: boolean) => void
}

const VERT = /* glsl */ `
  uniform float uSize;
  uniform float uPixelRatio;
  attribute float aSeed;
  attribute float aBright;
  varying float vBright;
  varying float vSeed;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float s = uSize * uPixelRatio * (0.7 + aSeed * 1.1) * (1.0 + aBright * 1.4);
    gl_PointSize = s * (10.0 / -mv.z);
    vBright = aBright;
    vSeed = aSeed;
  }
`

const FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform float uTime;
  varying float vBright;
  varying float vSeed;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    float twinkle = 0.75 + 0.25 * sin(uTime * (1.5 + vSeed * 3.0) + vSeed * 40.0);
    vec3 mint = vec3(0.37, 0.95, 0.69);
    vec3 white = vec3(0.92, 1.0, 0.97);
    vec3 col = mix(mint, white, 0.55 + 0.45 * vSeed);
    col = mix(col, vec3(1.0), vBright * 0.8);
    gl_FragColor = vec4(col, a * uOpacity * twinkle * (0.72 + 0.55 * vSeed + vBright));
  }
`

export class HeroEngine {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
  private group = new THREE.Group()
  private points: THREE.Points
  private rain: THREE.LineSegments
  private mat: THREE.ShaderMaterial
  private count: number
  private pos: Float32Array
  private vel: Float32Array
  private bright: Float32Array
  private seeds: Float32Array
  private delay: Float32Array
  private ceil: Float32Array
  private cloud: Float32Array
  private shapes: Record<ShapeId, Float32Array>
  private target: Float32Array
  private rainData: { x: number; z: number; y: number; len: number; speed: number }[] = []
  private raf = 0
  private start = performance.now()
  private last = performance.now()
  private running = false
  private mouse = new THREE.Vector2(-9, -9)
  private mouseNdc = new THREE.Vector2(0, 0)
  private mouseSmooth = new THREE.Vector2(0, 0)
  private mouseWorld = new THREE.Vector3(99, 99, 0)
  private hovering = false
  private worldH = 1
  private worldW = 1
  private ceilY = 2.5
  private pedY = -2.5
  private ceilRx = 1.5
  private ceilRy = 0.3
  private offsetX = 0
  private opts: EngineOptions
  private formed = false

  constructor(opts: EngineOptions) {
    this.opts = opts
    const mobile = window.innerWidth < 768
    this.count = mobile ? 5500 : 13000
    this.renderer = new THREE.WebGLRenderer({ canvas: opts.canvas, alpha: true, antialias: false, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    this.camera.position.set(0, 0, 10)
    this.scene.add(this.group)

    const n = this.count
    this.pos = new Float32Array(n * 3)
    this.vel = new Float32Array(n * 3)
    this.bright = new Float32Array(n)
    this.seeds = new Float32Array(n)
    this.delay = new Float32Array(n)
    this.ceil = new Float32Array(n * 3)
    this.cloud = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      this.seeds[i] = Math.random()
      this.delay[i] = 0.7 + Math.pow(Math.random(), 1.4) * 1.5
    }
    this.shapes = buildShapes(n)
    this.target = this.shapes.logo

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aBright', new THREE.BufferAttribute(this.bright, 1).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(this.seeds, 1))
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uSize: { value: mobile ? 3.8 : 4.2 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
      },
    })
    this.points = new THREE.Points(geo, this.mat)
    this.points.frustumCulled = false
    this.group.add(this.points)

    // falling light rain from the ceiling ring
    const RAIN = mobile ? 60 : 130
    const rainPos = new Float32Array(RAIN * 6)
    const rainCol = new Float32Array(RAIN * 6)
    for (let i = 0; i < RAIN; i++) {
      this.rainData.push({ x: 0, z: 0, y: 0, len: 0, speed: 0 })
      // top vertex dark (invisible under additive), bottom vertex bright
      rainCol.set([0, 0, 0, 0.55, 0.85, 0.75], i * 6)
    }
    const rgeo = new THREE.BufferGeometry()
    rgeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3).setUsage(THREE.DynamicDrawUsage))
    rgeo.setAttribute('color', new THREE.BufferAttribute(rainCol, 3))
    this.rain = new THREE.LineSegments(
      rgeo,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    this.rain.frustumCulled = false
    this.scene.add(this.rain)

    this.resize()
    this.seedPositions()
    window.addEventListener('resize', this.resize)
    window.addEventListener('pointermove', this.onPointer, { passive: true })
  }

  /** image-space (0..1) → world point on the z=0 plane, honouring object-fit: cover */
  private imgToWorld(ix: number, iy: number) {
    const vw = window.innerWidth
    const vh = this.opts.canvas.clientHeight || window.innerHeight
    const s = Math.max(vw / IMG_W, vh / IMG_H)
    const sx = (vw - IMG_W * s) / 2 + ix * IMG_W * s
    const sy = (vh - IMG_H * s) / 2 + iy * IMG_H * s
    return { x: (sx / vw - 0.5) * this.worldW, y: -(sy / vh - 0.5) * this.worldH }
  }

  private resize = () => {
    const c = this.opts.canvas
    const w = c.clientWidth || window.innerWidth
    const h = c.clientHeight || window.innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.worldH = 2 * this.camera.position.z * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    this.worldW = this.worldH * this.camera.aspect
    const top = this.imgToWorld(CEILING.cx, CEILING.cy)
    const edge = this.imgToWorld(CEILING.cx + CEILING.rx, CEILING.cy + CEILING.ry)
    this.ceilY = top.y
    this.ceilRx = Math.abs(edge.x - top.x)
    this.ceilRy = Math.abs(edge.y - top.y)
    this.pedY = this.imgToWorld(0.5, PEDESTAL.cy).y
    void PEDESTAL.rx
    const desktop = w >= 1024
    this.offsetX = desktop ? this.worldW * 0.045 : 0
    // keep the logo between ceiling and pedestal
    const room = (this.ceilY - this.pedY) * 0.8
    const scale = Math.min(1.08, room / 3.2, (this.worldW * (desktop ? 0.42 : 0.82)) / 3.2)
    this.group.scale.setScalar(scale)
    this.group.position.set(this.offsetX, (this.ceilY + this.pedY) / 2 + 0.05, 0)
    for (const r of this.rainData) this.respawnRain(r, true)
  }

  private respawnRain(r: { x: number; z: number; y: number; len: number; speed: number }, anywhere = false) {
    const a = Math.random() * Math.PI * 2
    const rr = Math.sqrt(Math.random())
    r.x = Math.cos(a) * this.ceilRx * rr * 0.9
    r.z = (Math.random() - 0.5) * 1.2
    r.len = 0.25 + Math.random() * 0.9
    r.speed = 1.4 + Math.random() * 2.2
    r.y = anywhere ? this.pedY + Math.random() * (this.ceilY - this.pedY) : this.ceilY + Math.sin(a) * this.ceilRy * rr
  }

  /** Particles start embedded in the ceiling LED ring (in group-local space). */
  private seedPositions() {
    const g = this.group
    const sc = g.scale.x
    for (let i = 0; i < this.count; i++) {
      const a = Math.random() * Math.PI * 2
      const rr = Math.sqrt(Math.random())
      const wx = Math.cos(a) * this.ceilRx * rr
      const wy = this.ceilY + Math.sin(a) * this.ceilRy * rr
      const lx = (wx - g.position.x) / sc
      const ly = (wy - g.position.y) / sc
      const lz = (Math.random() - 0.5) * 0.6
      this.ceil.set([lx, ly, lz], i * 3)
      this.pos.set([lx, ly, lz], i * 3)
      // cloud: churning ellipsoid in the middle of the room
      const ca = Math.random() * Math.PI * 2
      const cr = Math.pow(Math.random(), 0.6)
      this.cloud.set([Math.cos(ca) * 1.9 * cr, 0.5 + Math.sin(ca) * 0.9 * cr, (Math.random() - 0.5) * 1.6], i * 3)
    }
  }

  private onPointer = (e: PointerEvent) => {
    const rect = this.opts.canvas.getBoundingClientRect()
    if (e.clientY > rect.bottom || e.clientY < rect.top) {
      this.mouse.set(-9, -9)
      return
    }
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1)
    this.mouse.set(nx, ny)
    this.mouseNdc.set(nx, ny)
  }

  setShape(id: ShapeId, burst = true) {
    this.target = this.shapes[id]
    if (burst && !this.opts.reducedMotion) {
      for (let i = 0; i < this.count; i++) {
        const k = i * 3
        this.vel[k] += (Math.random() - 0.5) * 0.12
        this.vel[k + 1] += (Math.random() - 0.5) * 0.12 + 0.02
        this.vel[k + 2] += (Math.random() - 0.5) * 0.12
      }
    }
  }

  /** Big outward pulse from the cursor (click). */
  pulse() {
    const m = this.mouseWorld
    for (let i = 0; i < this.count; i++) {
      const k = i * 3
      const dx = this.pos[k] - m.x
      const dy = this.pos[k + 1] - m.y
      const d = Math.sqrt(dx * dx + dy * dy) + 0.05
      const f = Math.max(0, 1.6 - d) * 0.09
      this.vel[k] += (dx / d) * f
      this.vel[k + 1] += (dy / d) * f
      this.vel[k + 2] += (Math.random() - 0.5) * f * 2
      this.bright[i] = Math.min(1, this.bright[i] + f * 6)
    }
  }

  get isFormed() {
    return this.formed
  }

  play() {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  pause() {
    this.running = false
    cancelAnimationFrame(this.raf)
  }

  private tick = (now: number) => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.tick)
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    const t = this.opts.reducedMotion ? 10 : (now - this.start) / 1000
    const step = dt * 60

    this.mat.uniforms.uTime.value = t
    this.mat.uniforms.uOpacity.value = Math.min(1, t / 0.8)
    ;(this.rain.material as THREE.LineBasicMaterial).opacity = Math.min(0.55, Math.max(0, (t - 0.4) * 0.5))

    // group motion — ramps in once the logo has formed
    this.mouseSmooth.lerp(this.mouseNdc, 0.05)
    const sway = Math.min(1, Math.max(0, (t - 2.6) / 2))
    this.group.rotation.y = (Math.sin(t * 0.35) * 0.32 + this.mouseSmooth.x * 0.45) * sway
    this.group.rotation.x = (-this.mouseSmooth.y * 0.18 + Math.sin(t * 0.27) * 0.05) * sway
    this.group.updateMatrixWorld()

    // cursor → group-local space
    let mx = 99
    let my = 99
    if (this.mouse.x > -2) {
      const v = new THREE.Vector3(this.mouse.x, this.mouse.y, 0.5).unproject(this.camera)
      const dir = v.sub(this.camera.position).normalize()
      const dist = -this.camera.position.z / dir.z
      const world = this.camera.position.clone().add(dir.multiplyScalar(dist))
      const local = this.group.worldToLocal(world)
      mx = local.x
      my = local.y
    }
    this.mouseWorld.set(mx, my, 0)
    const hovering = Math.abs(mx) < 1.9 && Math.abs(my) < 1.9 && t > 2.5
    if (hovering !== this.hovering) {
      this.hovering = hovering
      this.opts.onHoverLogo?.(hovering)
    }

    const n = this.count
    const p = this.pos
    const v = this.vel
    const tg = this.target
    const R = 0.75
    const damp = Math.pow(0.86, step)
    const flow = t * 0.6
    for (let i = 0; i < n; i++) {
      const k = i * 3
      const d0 = this.delay[i]
      let tx: number, ty: number, tz: number, kS: number
      if (t < d0) {
        tx = this.ceil[k]
        ty = this.ceil[k + 1]
        tz = this.ceil[k + 2]
        kS = 0.05
      } else if (t < d0 + 1.0 + this.seeds[i] * 0.5) {
        // rain down & churn into a cloud
        const a = flow + i * 0.001
        tx = this.cloud[k] * Math.cos(a) - this.cloud[k + 2] * Math.sin(a)
        ty = this.cloud[k + 1]
        tz = this.cloud[k] * Math.sin(a) + this.cloud[k + 2] * Math.cos(a)
        kS = 0.012
        v[k + 1] -= 0.0025 * step
      } else {
        tx = tg[k]
        ty = tg[k + 1]
        tz = tg[k + 2]
        kS = 0.028 + this.seeds[i] * 0.02
      }
      // idle shimmer so the solid shape breathes like dust
      const sh = 0.004
      v[k] += ((tx - p[k]) * kS + Math.sin(t * 2 + i) * sh * 0.3) * step
      v[k + 1] += ((ty - p[k + 1]) * kS + Math.cos(t * 1.7 + i * 0.7) * sh * 0.3) * step
      v[k + 2] += (tz - p[k + 2]) * kS * step

      // cursor repulsion + glow
      const dx = p[k] - mx
      const dy = p[k + 1] - my
      const dd = dx * dx + dy * dy
      if (dd < R * R) {
        const d = Math.sqrt(dd) + 0.0001
        const f = (1 - d / R) * 0.03 * step
        v[k] += (dx / d) * f
        v[k + 1] += (dy / d) * f
        v[k + 2] += f * 0.6 * (this.seeds[i] - 0.5)
        this.bright[i] = Math.min(1, this.bright[i] + (1 - d / R) * 0.25)
      }
      this.bright[i] *= Math.pow(0.93, step)

      v[k] *= damp
      v[k + 1] *= damp
      v[k + 2] *= damp
      p[k] += v[k] * step
      p[k + 1] += v[k + 1] * step
      p[k + 2] += v[k + 2] * step
    }
    this.formed = t > 3.2
    this.points.geometry.attributes.position.needsUpdate = true
    this.points.geometry.attributes.aBright.needsUpdate = true

    // rain
    const rp = this.rain.geometry.attributes.position as THREE.BufferAttribute
    const arr = rp.array as Float32Array
    for (let i = 0; i < this.rainData.length; i++) {
      const r = this.rainData[i]
      r.y -= r.speed * dt
      if (r.y - r.len < this.pedY) this.respawnRain(r)
      arr.set([r.x, r.y + r.len, r.z, r.x, r.y, r.z], i * 6)
    }
    rp.needsUpdate = true

    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.pause()
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('pointermove', this.onPointer)
    this.points.geometry.dispose()
    this.mat.dispose()
    this.rain.geometry.dispose()
    ;(this.rain.material as THREE.Material).dispose()
    this.renderer.dispose()
  }
}
