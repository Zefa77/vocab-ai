import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import atrium from '@/assets/atrium-hero.jpg'
import { HeroEngine } from './HeroEngine'
import type { ShapeId } from './shapes'
import { prefersReducedMotion } from '@/lib/hooks'

const SYSTEMS: { id: ShapeId; tag: string; title: string; meta: string; cta: string; href: string }[] = [
  { id: 'logo', tag: 'System 01 / Core', title: 'PROMPTER OS', meta: '0.8B params · one local file · 509.9 MB', cta: 'View system', href: '#systems' },
  { id: 'lock', tag: 'System 02 / Shield', title: 'TOKEN LOCK', meta: 'code · paths · URLs · quotes · 100% kept', cta: 'View shield', href: '#systems' },
  { id: 'orb', tag: 'System 03 / Runtime', title: 'LOCAL CORE', meta: 'Ollama · CPU only · 0 bytes sent', cta: 'View vault', href: '#vault' },
  { id: 'modes', tag: 'System 04 / Router', title: '8 MODES', meta: 'one model · zero weight swaps', cta: 'View modes', href: '#modes' },
]

export function Hero() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const engineRef = useRef<HeroEngine | null>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState(0) // 0 nothing, 1 headline, 2 body, 3 hud
  const [active, setActive] = useState(0)
  const [hoverLogo, setHoverLogo] = useState(false)
  const reduced = useRef(prefersReducedMotion())

  // engine lifecycle
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let engine: HeroEngine
    try {
      engine = new HeroEngine({ canvas, reducedMotion: reduced.current, onHoverLogo: setHoverLogo })
    } catch {
      return // no WebGL — the photo still carries the hero
    }
    engineRef.current = engine
    engine.play()
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? engine.play() : engine.pause()))
    io.observe(canvas)
    return () => {
      io.disconnect()
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  // intro choreography: ceiling light first, then the copy
  useEffect(() => {
    if (reduced.current) {
      setStage(3)
      return
    }
    const ts = [setTimeout(() => setStage(1), 850), setTimeout(() => setStage(2), 1500), setTimeout(() => setStage(3), 2500)]
    return () => ts.forEach(clearTimeout)
  }, [])

  // auto-cycle systems
  useEffect(() => {
    if (stage < 3 || hoverLogo) return
    const id = setTimeout(() => go(1), 7000)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, stage, hoverLogo])

  const go = (dir: number) => {
    setActive((a) => {
      const next = (a + dir + SYSTEMS.length) % SYSTEMS.length
      engineRef.current?.setShape(SYSTEMS[next].id)
      return next
    })
  }

  // "VIEW" cursor bubble that trails the pointer over the logo
  useEffect(() => {
    let raf = 0
    let x = 0
    let y = 0
    let tx = 0
    let ty = 0
    const move = (e: PointerEvent) => {
      tx = e.clientX
      ty = e.clientY
    }
    const loop = () => {
      x += (tx - x) * 0.2
      y += (ty - y) * 0.2
      if (cursorRef.current) cursorRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
      raf = requestAnimationFrame(loop)
    }
    window.addEventListener('pointermove', move, { passive: true })
    raf = requestAnimationFrame(loop)
    return () => {
      window.removeEventListener('pointermove', move)
      cancelAnimationFrame(raf)
    }
  }, [])

  // subtle parallax on the photo
  const bgRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (reduced.current) return
    const move = (e: PointerEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5
      const ny = e.clientY / window.innerHeight - 0.5
      if (bgRef.current) bgRef.current.style.transform = `scale(1.04) translate3d(${nx * -10}px, ${ny * -6}px, 0)`
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  const sys = SYSTEMS[active]

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative h-[100svh] min-h-[640px] w-full overflow-hidden bg-ink"
      onClick={(e) => {
        if (hoverLogo && !(e.target as HTMLElement).closest('a,button')) {
          engineRef.current?.pulse()
          go(1)
        }
      }}
      style={{ cursor: hoverLogo ? 'none' : undefined }}
    >
      <img
        ref={bgRef}
        src={atrium}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover transition-[opacity,filter] duration-[1800ms]"
        style={{ transform: 'scale(1.04)', opacity: 1, filter: stage >= 1 ? 'brightness(1)' : 'brightness(0.75)' }}
      />
      {/* readability + vignette */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_55%_45%,transparent_30%,rgba(2,5,4,0.75)_100%)]" />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-[60%] bg-gradient-to-r from-[rgba(2,5,4,0.8)] via-[rgba(2,5,4,0.35)] to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />

      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />

      {/* left scroll tick */}
      <div
        className="absolute left-[2.2%] top-1/2 hidden h-10 w-px -translate-y-1/2 bg-white/60 transition-opacity duration-1000 lg:block"
        style={{ opacity: stage >= 2 ? 1 : 0 }}
      />

      {/* Copy */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-end px-6 pb-28 sm:px-10 lg:px-[5.5%] lg:pb-[9.5vh]">
        <div className={stage >= 1 ? 'is-in' : ''}>
          <h1 className="display max-w-[11ch] text-[clamp(2.7rem,5.4vw,5.4rem)] text-white">
            <span className="reveal-line">
              <span style={{ ['--d' as string]: '0ms' }}>Prompt</span>
            </span>
            <span className="reveal-line">
              <span style={{ ['--d' as string]: '110ms' }}>Intelligence.</span>
            </span>
            <span className="reveal-line">
              <span style={{ ['--d' as string]: '220ms' }}>
                <em className="accent pr-[0.18em] text-[1.12em] leading-none">without</em>noise.
              </span>
            </span>
          </h1>
        </div>
        <div className={stage >= 2 ? 'is-in' : ''}>
          <p className="fade-up mt-6 max-w-[25rem] text-[15px] leading-relaxed text-white/70">
            Turn vague wording into sharp, directional prompts as you type — code, paths and URLs locked verbatim, all
            from one 509.9 MB model that never leaves your laptop.
          </p>
          <div className="fade-up mt-8 flex flex-wrap items-center gap-7" style={{ ['--d' as string]: '120ms' }}>
            <a href="#playground" className="btn-mint">
              Start sharpening
              <span className="btn-orb">
                <ArrowRight size={16} />
              </span>
            </a>
            <a href="#systems" className="link-underline">
              Explore the systems
            </a>
          </div>
        </div>
      </div>

      {/* Bottom HUD */}
      <div
        className="absolute inset-x-0 bottom-0 z-10 mx-auto flex max-w-[1440px] items-end justify-between px-6 pb-6 transition-opacity duration-1000 sm:px-10 lg:px-[5.5%]"
        style={{ opacity: stage >= 3 ? 1 : 0 }}
      >
        <div className="flex flex-wrap items-center gap-x-10 gap-y-2">
          <div className="flex items-center gap-3">
            <span className="mono text-[9.5px] text-white/45">Model size</span>
            <span className="text-[13px] font-semibold tabular-nums text-white">509.9 MB</span>
            <span className="mono rounded-full border border-mint/30 bg-mint/10 px-2 py-0.5 text-[9px] text-mint">Q4_K_M</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="mono text-[9.5px] text-white/45">Tokens kept</span>
            <span className="text-[13px] font-semibold tabular-nums text-white">100%</span>
          </div>
        </div>
        <div className="hidden items-center gap-4 md:flex">
          <span className="mono text-[9.5px] text-white/45">Scroll to explore</span>
          <span className="block h-8 w-px overflow-hidden bg-white/15">
            <span className="block h-1/2 w-full animate-[scrollcue_2s_var(--ease-in-out)_infinite] bg-mint" />
          </span>
        </div>
      </div>

      {/* System callout (top-right, leader line to the hologram) */}
      <div
        className="absolute right-[5.5%] top-[24%] z-10 hidden w-[250px] transition-all duration-1000 lg:block"
        style={{ opacity: stage >= 3 ? 1 : 0, transform: stage >= 3 ? 'none' : 'translateY(10px)' }}
      >
        <svg className="pointer-events-none absolute -left-[110px] top-[38px] h-[120px] w-[110px] overflow-visible" aria-hidden="true">
          <path d="M110 0 L40 0 L0 90" fill="none" stroke="rgba(220,255,240,0.55)" strokeWidth="1" />
          <circle cx="0" cy="90" r="2.5" fill="#dfffee" />
        </svg>
        <div key={active} className="animate-[calloutIn_600ms_var(--ease-out)]">
          <div className="mono flex items-center gap-2 text-[9.5px] text-white/55">
            <span className="live-dot" />
            {sys.tag}
          </div>
          <div className="mt-2 text-[27px] font-light tracking-[0.08em] text-white">{sys.title}</div>
          <div className="mono mt-1.5 border-t border-white/15 pt-1.5 text-[9px] text-white/50">{sys.meta}</div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <a
            href={sys.href}
            className="mono inline-flex items-center gap-2 rounded-full border border-mint/40 bg-mint/10 px-3.5 py-1.5 text-[9.5px] text-mint transition-colors hover:bg-mint hover:text-ink"
          >
            {sys.cta} <ArrowRight size={11} />
          </a>
          <div className="mono flex items-center gap-1 text-[10px] text-white/60">
            <button aria-label="Previous system" onClick={() => go(-1)} className="grid h-6 w-6 place-items-center rounded-full hover:bg-white/10">
              <ChevronLeft size={13} />
            </button>
            <span className="tabular-nums">0{active + 1}/0{SYSTEMS.length}</span>
            <button aria-label="Next system" onClick={() => go(1)} className="grid h-6 w-6 place-items-center rounded-full hover:bg-white/10">
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* VIEW cursor */}
      <div
        ref={cursorRef}
        className="pointer-events-none fixed left-0 top-0 z-50 hidden md:block"
        aria-hidden="true"
      >
        <div
          className="mono grid h-14 w-14 place-items-center rounded-full bg-mint text-[9px] font-semibold text-ink shadow-[0_0_40px_rgba(94,242,176,0.7)] transition-[transform,opacity] duration-300"
          style={{ transform: hoverLogo ? 'scale(1)' : 'scale(0.2)', opacity: hoverLogo ? 1 : 0, transitionTimingFunction: 'var(--ease-out)' }}
        >
          View
        </div>
      </div>
    </section>
  )
}
