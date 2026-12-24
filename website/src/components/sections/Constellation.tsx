import { useEffect, useRef } from 'react'
import { useInView, useScrollProgress, useVisible } from '@/lib/hooks'

const WORDS: [string, string][] = [
  ['thing', 'flow'],
  ['fix', 'resolve'],
  ['nicer', 'hierarchy'],
  ['faster', 'p95 < 200ms'],
  ['weird', 'race condition'],
  ['stuff', 'state'],
  ['better', 'measurable'],
  ['kinda', '—'],
  ['broken', 'regression'],
  ['cool', 'staggered'],
]

/** PHASE II — a slowly turning constellation where vague words resolve into sharp ones. */
export function Constellation() {
  const wrap = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const prog = useRef(0)
  const visible = useVisible(wrap)
  const [textRef, inView] = useInView<HTMLDivElement>(0.4)

  useScrollProgress(wrap, (p) => {
    prog.current = p
  })

  useEffect(() => {
    const cv = canvas.current
    if (!cv || !visible) return
    const ctx = cv.getContext('2d')!
    const dpr = Math.min(window.devicePixelRatio, 2)
    let w = 0
    let h = 0
    const resize = () => {
      w = cv.clientWidth
      h = cv.clientHeight
      cv.width = w * dpr
      cv.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // nodes in a 3D cloud
    const N = 34
    const nodes = Array.from({ length: N }, (_, i) => ({
      x: (Math.random() - 0.5) * 2.4,
      y: (Math.random() - 0.5) * 1.5,
      z: (Math.random() - 0.5) * 1.6,
      dust: Array.from({ length: 22 }, () => [(Math.random() - 0.5) * 0.09, (Math.random() - 0.5) * 0.09, Math.random()]),
      word: i < WORDS.length ? WORDS[i] : null,
    }))
    const edges: [number, number][] = []
    nodes.forEach((a, i) => {
      const d = nodes
        .map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 }))
        .filter((o) => o.j !== i)
        .sort((m, n) => m.d - n.d)
      for (let k = 0; k < 2; k++) if (i < d[k].j) edges.push([i, d[k].j])
    })

    let raf = 0
    const start = performance.now()
    const draw = (now: number) => {
      const t = (now - start) / 1000
      const p = prog.current
      ctx.clearRect(0, 0, w, h)
      const ry = t * 0.06 + p * 1.6
      const rx = 0.25 + Math.sin(t * 0.1) * 0.05
      const cy = Math.cos(ry)
      const sy = Math.sin(ry)
      const cx = Math.cos(rx)
      const sx = Math.sin(rx)
      const f = Math.min(w, h * 1.6) * 0.55
      const proj = nodes.map((n) => {
        const x1 = n.x * cy - n.z * sy
        const z1 = n.x * sy + n.z * cy
        const y1 = n.y * cx - z1 * sx
        const z2 = n.y * sx + z1 * cx
        const s = 2.6 / (2.6 + z2)
        return { x: w * 0.55 + x1 * f * s, y: h * 0.52 + y1 * f * s, s, z: z2 }
      })
      // streaks
      ctx.lineWidth = 1
      for (const [a, b] of edges) {
        const A = proj[a]
        const B = proj[b]
        const g = ctx.createLinearGradient(A.x, A.y, B.x, B.y)
        const al = 0.18 + 0.3 * ((A.s + B.s) / 2 - 0.7)
        g.addColorStop(0, `rgba(230,255,245,${al})`)
        g.addColorStop(0.5, `rgba(230,255,245,${al * 0.25})`)
        g.addColorStop(1, `rgba(230,255,245,${al})`)
        ctx.strokeStyle = g
        ctx.beginPath()
        ctx.moveTo(A.x, A.y)
        ctx.lineTo(B.x, B.y)
        ctx.stroke()
      }
      // dust clusters
      nodes.forEach((n, i) => {
        const P = proj[i]
        for (const [dx, dy, r] of n.dust) {
          const tw = 0.5 + 0.5 * Math.sin(t * 2 + r * 30)
          ctx.fillStyle = `rgba(225,255,240,${(0.25 + tw * 0.55) * P.s})`
          ctx.fillRect(P.x + dx * f * P.s, P.y + dy * f * P.s, 1.4, 1.4)
        }
        ctx.fillStyle = `rgba(255,255,255,${0.9 * P.s})`
        ctx.beginPath()
        ctx.arc(P.x, P.y, 1.8 * P.s, 0, Math.PI * 2)
        ctx.fill()
        if (n.word && P.z < 0.4) {
          // vague → sharp as the section scrolls
          const flip = Math.min(1, Math.max(0, (p - 0.15 - i * 0.03) * 6))
          ctx.font = `500 ${Math.round(10 + 3 * P.s)}px JetBrains Mono, monospace`
          ctx.fillStyle = `rgba(160,175,168,${(1 - flip) * 0.8})`
          ctx.fillText(n.word[0], P.x + 8, P.y - 6)
          ctx.fillStyle = `rgba(125,255,198,${flip * 0.95})`
          ctx.fillText(n.word[1], P.x + 8, P.y - 6 - (1 - flip) * 8)
        }
      })
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [visible])

  return (
    <section ref={wrap} className="relative h-[220vh] bg-ink" aria-label="Language">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden="true" />
        <div ref={textRef} className={`${inView ? 'is-in' : ''} relative mx-auto max-w-[1440px] px-6 pt-[22vh] sm:px-10 lg:px-[14%]`}>
          <div className="mono fade-up text-[10px] text-mint/70">Phase II — Language</div>
          <h2 className="mt-4 text-[clamp(2.4rem,4.6vw,4.2rem)] font-medium leading-[1.02] tracking-[-0.02em] text-white">
            <span className="reveal-line">
              <span>Every word</span>
            </span>
            <span className="reveal-line">
              <span className="accent" style={{ ['--d' as string]: '100ms' }}>
                becomes intent.
              </span>
            </span>
          </h2>
          <p className="fade-up mt-6 max-w-[22rem] text-[14px] leading-relaxed text-white/55" style={{ ['--d' as string]: '200ms' }}>
            Prompter maps the weak, vague words you type — <span className="text-white/80">thing, nicer, faster</span> — onto the precise vocabulary a model actually steers by.
          </p>
        </div>
      </div>
    </section>
  )
}
