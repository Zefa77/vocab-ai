import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Cpu, Sparkles } from 'lucide-react'
import { Headline } from '@/components/ui/Headline'
import { PROMPTER_EXAMPLES, type ExampleMode } from '@/data/prompterData'
import { simulateLiveSharpener } from '@/lib/liveSharpener'
import { useVisible } from '@/lib/hooks'

const MODES: ExampleMode[] = ['Normal', 'Technical', 'Concise', 'Diagnostic', 'Formal', 'Spec', 'Polish']

const STEPS = [
  { n: '01', name: 'Draft', sub: 'Raw wording as you typed it', note: 'Code & URLs scanned' },
  { n: '02', name: 'Token mask', sub: 'Backticks, paths & quotes locked', note: '100% preserved · 0 leaks' },
  { n: '03', name: '0.8B rewrite', sub: 'Qwen 3.5 LoRA · temp 0.2', note: 'Local CPU · offline' },
  { n: '04', name: 'Delivered', sub: 'Ready to paste into your AI', note: 'Tab to accept' },
]

/**
 * 02 — LIVE SHARPENER (replaces the "Money moves" globe section).
 * Left: interactive 4-step pipeline + real prompt input.
 * Right: draggable 3D particle sphere that pulses on every rewrite + upgraded output.
 */
export function Playground() {
  const wrap = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const visible = useVisible(wrap)
  const [mode, setMode] = useState<ExampleMode>('Technical')
  const [input, setInput] = useState(PROMPTER_EXAMPLES[1].input)
  const [step, setStep] = useState(3)
  const [copied, setCopied] = useState(false)
  const pulse = useRef(0)

  const matched = useMemo(
    () => PROMPTER_EXAMPLES.find((e) => e.mode === mode && e.input.trim() === input.trim()),
    [mode, input],
  )
  const live = useMemo(() => simulateLiveSharpener(input, mode), [input, mode])
  const output = matched ? matched.afterPrompter : live.upgraded
  const locked = matched ? matched.protectedTokens : live.protectedTokens
  const highlights = matched ? matched.upgradeHighlights : live.highlights

  // pulse the orb whenever the prompt changes
  useEffect(() => {
    pulse.current = 1
    setStep(0)
    const ts = [1, 2, 3].map((k) => setTimeout(() => setStep(k), k * 140))
    return () => ts.forEach(clearTimeout)
  }, [input, mode])

  // draggable 3D particle orb (vanilla Canvas2D — zero extra WebGL contexts)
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

    // fibonacci sphere points
    const pts = Array.from({ length: 1400 }, (_, i) => {
      const t = (i + 0.5) / 1400
      const phi = Math.acos(1 - 2 * t)
      const th = Math.PI * (1 + Math.sqrt(5)) * i
      // cluster into "continents" of meaning
      const cluster = 0.5 + 0.5 * Math.sin(th * 1.1) * Math.cos(phi * 3.2)
      return {
        x: Math.cos(th) * Math.sin(phi),
        y: Math.cos(phi),
        z: Math.sin(th) * Math.sin(phi),
        keep: cluster > 0.38 || i % 7 === 0,
        bright: cluster > 0.65,
      }
    }).filter((p) => p.keep)

    // 4 pins on the sphere = the 4 pipeline stages
    const pins = [
      { label: 'DRAFT', lat: 0.4, lon: -0.9 },
      { label: 'MASK', lat: 0.25, lon: -0.1 },
      { label: '0.8B', lat: 0.1, lon: 0.65 },
      { label: 'SHARP', lat: -0.35, lon: 1.25 },
    ].map((p) => ({
      label: p.label,
      x: Math.cos(p.lat) * Math.cos(p.lon),
      y: Math.sin(p.lat),
      z: Math.cos(p.lat) * Math.sin(p.lon),
    }))

    let rotY = 0
    let drag = false
    let lx = 0
    const down = (e: PointerEvent) => {
      drag = true
      lx = e.clientX
      cv.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!drag) return
      rotY += (e.clientX - lx) * 0.008
      lx = e.clientX
    }
    const up = () => {
      drag = false
    }
    cv.addEventListener('pointerdown', down)
    cv.addEventListener('pointermove', move)
    cv.addEventListener('pointerup', up)

    let raf = 0
    const draw = () => {
      if (!drag) rotY += 0.0028
      pulse.current *= 0.94
      ctx.clearRect(0, 0, w, h)
      const R = Math.min(w, h) * 0.41
      const cx = w / 2
      const cy = h / 2

      // rim + mint hemisphere glow
      const halo = ctx.createRadialGradient(cx + R * 0.45, cy - R * 0.1, R * 0.1, cx, cy, R * 1.15)
      halo.addColorStop(0, `rgba(94,242,176,${0.28 + pulse.current * 0.2})`)
      halo.addColorStop(0.6, 'rgba(30,110,76,0.12)')
      halo.addColorStop(1, 'rgba(4,7,6,0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = 'rgba(168,245,210,0.18)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.stroke()

      const c = Math.cos(rotY)
      const s = Math.sin(rotY)
      for (const p of pts) {
        const x = p.x * c - p.z * s
        const z = p.x * s + p.z * c
        if (z < -0.15) continue
        const a = Math.max(0, (z + 0.15) / 1.15)
        ctx.fillStyle = p.bright ? `rgba(215,255,235,${0.25 + a * 0.7})` : `rgba(120,230,180,${0.12 + a * 0.5})`
        ctx.fillRect(cx + x * R, cy - p.y * R, 1.6, 1.6)
      }

      // arc connecting the 4 pins
      const proj = pins.map((p) => {
        const x = p.x * c - p.z * s
        const z = p.x * s + p.z * c
        return { label: p.label, sx: cx + x * R, sy: cy - p.y * R, z }
      })
      ctx.strokeStyle = `rgba(155,255,212,${0.5 + pulse.current * 0.4})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      proj.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.sx, p.sy)
        else ctx.lineTo(p.sx, p.sy)
      })
      ctx.stroke()
      proj.forEach((p) => {
        if (p.z < -0.25) return
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(p.sx, p.sy, 3, 0, Math.PI * 2)
        ctx.fill()
        ctx.font = '600 9px JetBrains Mono, monospace'
        ctx.fillStyle = 'rgba(220,255,240,0.8)'
        ctx.fillText(p.label, p.sx + 7, p.sy + 3)
      })
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      cv.removeEventListener('pointerdown', down)
      cv.removeEventListener('pointermove', move)
      cv.removeEventListener('pointerup', up)
    }
  }, [visible])

  const pickPreset = (m: ExampleMode) => {
    setMode(m)
    const ex = PROMPTER_EXAMPLES.find((e) => e.mode === m)
    if (ex) setInput(ex.input)
  }

  const copyOut = async () => {
    await navigator.clipboard?.writeText(output)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <section id="playground" ref={wrap} className="relative bg-ink py-28">
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-[5.5%]">
        <div className="flex justify-end">
          <Headline align="right" kicker="02 — Live sharpener" icon={<Cpu size={13} />} title={['Words move.']} accent="Intent leads." />
        </div>

        <div className="mt-14 grid items-center gap-10 lg:grid-cols-[0.95fr_1fr_1.05fr]">
          {/* Pipeline steps */}
          <div className="space-y-3">
            {STEPS.map((s, i) => {
              const on = i === step
              return (
                <button
                  key={s.n}
                  onClick={() => setStep(i)}
                  className={`block w-full rounded-xl border p-4 text-left transition-all ${
                    on
                      ? 'border-mint/45 bg-mint/[0.08] shadow-[0_0_30px_-10px_rgba(94,242,176,0.45)]'
                      : 'border-white/[0.06] bg-transparent opacity-55 hover:opacity-85'
                  }`}
                >
                  <div className="flex items-baseline gap-3">
                    <span className={`mono text-[10px] ${on ? 'text-mint' : 'text-white/40'}`}>{s.n}</span>
                    <div>
                      <div className="text-[14px] font-semibold text-white">{s.name}</div>
                      <div className="mt-0.5 text-[12px] text-white/50">{s.sub}</div>
                      <div className="mono mt-2 text-[9px] text-mint/80">{s.note}</div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Particle orb */}
          <div className="relative flex flex-col items-center">
            <canvas ref={canvas} className="h-[340px] w-full max-w-[380px] cursor-grab active:cursor-grabbing" />
            <div className="mono mt-2 text-[9px] text-white/35">Drag to rotate · Live rewrite pulse</div>
            <div className="mt-6 flex items-center gap-8 border-t border-white/[0.07] pt-5">
              {[
                ['8', 'Modes'],
                ['509 MB', 'Total size'],
                ['100%', 'Local'],
              ].map(([v, k]) => (
                <div key={k} className="text-center">
                  <div className="text-[18px] font-semibold tabular-nums text-white">{v}</div>
                  <div className="mono mt-0.5 text-[8.5px] text-white/40">{k}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive sandbox */}
          <div className="glass rounded-2xl p-6">
            <div className="flex flex-wrap gap-1.5">
              {MODES.map((m) => (
                <button
                  key={m}
                  onClick={() => pickPreset(m)}
                  className={`mono rounded-full px-2.5 py-1 text-[9px] transition-colors ${
                    mode === m ? 'bg-mint text-ink font-semibold' : 'border border-white/10 text-white/55 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <label className="mono mt-5 block text-[9px] text-white/40" htmlFor="draft-prompt">
              Your rough prompt
            </label>
            <textarea
              id="draft-prompt"
              rows={3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/50 p-3.5 text-[14px] leading-relaxed text-white/90 placeholder:text-white/30 focus:border-mint/60 focus:outline-none"
              placeholder="Type a messy prompt with `file.ts` or https://..."
            />

            <div className="mt-5 flex items-center justify-between">
              <span className="mono flex items-center gap-2 text-[9px] text-mint">
                <Sparkles size={11} /> Prompter · {mode}
              </span>
              <button
                onClick={copyOut}
                className="mono inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[9px] text-white/70 hover:border-mint/50 hover:text-white"
              >
                {copied ? <Check size={11} className="text-mint" /> : <Copy size={11} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="mt-2 min-h-[104px] rounded-xl border border-mint/25 bg-mint/[0.05] p-3.5 text-[14px] leading-relaxed text-white">
              {output}
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {locked.map((tok) => (
                <span key={tok} className="mono rounded-md border border-mint/30 bg-mint/10 px-2 py-0.5 text-[9px] normal-case tracking-normal text-mint">
                  locked {tok}
                </span>
              ))}
              {highlights.slice(0, 2).map((h) => (
                <span key={h} className="rounded-md border border-white/10 px-2 py-0.5 text-[11px] text-white/55">
                  {h}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
