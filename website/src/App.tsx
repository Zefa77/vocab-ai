import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { AITelemetryOverlay } from '@/components/AITelemetryOverlay'
import { PersistentHud } from '@/components/PersistentHud'
import { PrompterIrisCanvas } from '@/components/PrompterIrisCanvas'
import type { ScrollMotionState } from '@/components/PrompterIrisCanvas'
import {
  AI_INSPECTION_NODES,
  BENCHMARK_ROWS,
  OLLAMA_SETUP_COMMANDS,
  PROMPTER_EXAMPLES,
  STAGES,
} from '@/data/prompterData'
import type { StageIndex } from '@/data/prompterData'

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function renderWithProtectedTokens(text: string, tokens: string[]) {
  if (!tokens.length) return text
  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const regex = new RegExp(`(${escaped.join('|')})`, 'g')
  const parts = text.split(regex)
  return parts.map((part, idx) =>
    tokens.includes(part) ? (
      <mark
        key={idx}
        className="font-mono-hud text-[0.88em] px-1.5 py-0.5 rounded bg-[#1A1B1C] text-[#FFE37A] font-medium"
      >
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    ),
  )
}

export function App() {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const stageRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null])
  const scrollMotionRef = useRef<ScrollMotionState>({
    raw: 0,
    lerped: 0,
    velocity: 0,
    stageFloat: 0,
  })

  const [activeStage, setActiveStage] = useState<StageIndex>(0)
  const [discoveredCount, setDiscoveredCount] = useState(0)
  const [selectedExampleId, setSelectedExampleId] = useState<string>(PROMPTER_EXAMPLES[0].id)
  const [showUntunedBase, setShowUntunedBase] = useState(false)
  const [copiedSetup, setCopiedSetup] = useState(false)

  const activeStageRef = useRef<StageIndex>(0)

  const scrollToStage = useCallback((index: StageIndex) => {
    const track = trackRef.current
    if (!track) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const maxScroll = Math.max(track.offsetHeight - window.innerHeight, 1)
    const targetY = track.offsetTop + (index / 3) * maxScroll
    window.scrollTo({ top: targetY, behavior: reduced ? 'auto' : 'smooth' })
  }, [])

  // 400vh scroll-scrubbed choreography (zero per-frame React re-renders)
  useEffect(() => {
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = reducedQuery.matches
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches
    }
    reducedQuery.addEventListener('change', onMotionChange)

    const syncRawScroll = () => {
      const track = trackRef.current
      if (!track) return
      const maxScroll = Math.max(track.offsetHeight - window.innerHeight, 1)
      scrollMotionRef.current.raw = clamp((window.scrollY - track.offsetTop) / maxScroll, 0, 1)
    }

    syncRawScroll()
    window.addEventListener('scroll', syncRawScroll, { passive: true })
    window.addEventListener('resize', syncRawScroll)

    let rafId = 0
    let lastTime = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const state = scrollMotionRef.current
      const alpha = reducedMotion ? 1 : 1 - Math.exp(-8.5 * dt)
      const prev = state.lerped
      state.lerped =
        Math.abs(state.raw - prev) < 0.0001 ? state.raw : prev + (state.raw - prev) * alpha
      state.velocity = (state.lerped - prev) / Math.max(dt, 0.001)
      state.stageFloat = state.lerped * 3

      // Update each stage DOM layer directly with upward glide + opacity crossfade
      for (let i = 0; i < 4; i++) {
        const el = stageRefs.current[i]
        if (!el) continue
        const delta = state.stageFloat - i
        const absDelta = Math.abs(delta)
        const t = clamp((absDelta - 0.14) / (0.54 - 0.14), 0, 1)
        const smooth = t * t * (3 - 2 * t)
        const opacity = 1 - smooth

        let translateY = 0
        if (!reducedMotion) {
          if (delta < 0) {
            const p = clamp(-delta / 0.65, 0, 1)
            translateY = 40 * (1 - Math.pow(1 - p, 3))
          } else if (delta > 0) {
            const p = clamp(delta / 0.65, 0, 1)
            translateY = -44 * (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2)
          }
        }

        el.style.opacity = opacity.toFixed(3)
        el.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`
        el.style.visibility = opacity < 0.01 ? 'hidden' : 'visible'
      }

      // Discrete React state update only when crossing stage threshold with hysteresis
      const current = activeStageRef.current
      const rounded = clamp(Math.round(state.stageFloat), 0, 3) as StageIndex
      if (rounded !== current && Math.abs(state.stageFloat - current) > 0.54) {
        activeStageRef.current = rounded
        setActiveStage(rounded)
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', syncRawScroll)
      window.removeEventListener('resize', syncRawScroll)
      reducedQuery.removeEventListener('change', onMotionChange)
    }
  }, [])

  // Keyboard stage navigation (ArrowUp/Down, Home/End)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          (activeEl as HTMLElement).isContentEditable)
      ) {
        return
      }
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault()
        scrollToStage(Math.min(activeStageRef.current + 1, 3) as StageIndex)
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault()
        scrollToStage(Math.max(activeStageRef.current - 1, 0) as StageIndex)
      } else if (e.key === 'Home') {
        e.preventDefault()
        scrollToStage(0)
      } else if (e.key === 'End') {
        e.preventDefault()
        scrollToStage(3)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [scrollToStage])

  const selectedExample =
    PROMPTER_EXAMPLES.find((ex) => ex.id === selectedExampleId) ?? PROMPTER_EXAMPLES[0]

  const handleCopySetup = async () => {
    try {
      await navigator.clipboard.writeText(OLLAMA_SETUP_COMMANDS.join('\n'))
      setCopiedSetup(true)
      window.setTimeout(() => setCopiedSetup(false), 2000)
    } catch {
      // Clipboard blocked in insecure context; ignore gracefully
    }
  }

  return (
    <main ref={trackRef} className="relative h-[400vh] bg-[#D4D6D7] text-[#1A1B1C]">
      <div className="sticky top-0 h-[100dvh] w-full overflow-hidden">
        {/* Layer 0: 60fps 3D-Projected Optical Fiber -> Radial Iris -> Halo -> Dial Canvas */}
        <PrompterIrisCanvas scrollMotionRef={scrollMotionRef} className="z-0" />

        {/* Layer 1: Subtle architectural edge vignette */}
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none stage-vignette z-10"
        />

        {/* Layer 2: Pointer-Reactive AI Telemetry Overlay ("move to reveal AI info") */}
        <AITelemetryOverlay
          activeStage={activeStage}
          onDiscoveredCountChange={setDiscoveredCount}
        />

        {/* Layer 3: Persistent HUD Chrome */}
        <PersistentHud
          activeStage={activeStage}
          discoveredCount={discoveredCount}
          totalNodes={AI_INSPECTION_NODES.length}
          onSelectStage={scrollToStage}
        />

        {/* ================================================================
            STAGE ( A ) [ 001.004 ] — Hero & Optical Fiber Bundle
           ================================================================ */}
        <section
          ref={(el) => {
            stageRefs.current[0] = el as HTMLDivElement | null
          }}
          aria-hidden={activeStage !== 0}
          className={`absolute inset-0 z-30 pointer-events-none ${
            activeStage === 0 ? '' : 'invisible'
          }`}
        >
          <div className="relative w-full h-full px-5 sm:px-11 pt-24 pb-16 sm:pb-12 flex flex-col justify-between md:block">
            {/* Bottom-Left Editorial Mixed-Case Display Headline (IRIS_AI composition) */}
            <div className="mt-auto md:mt-0 md:absolute md:left-11 md:bottom-14 max-w-lg">
              <h1 className="iris-display text-[clamp(2.35rem,5.4vw,4.6rem)] uppercase tracking-[-0.035em]">
                <span className="block">SHARPEN EVERY</span>
                <span className="block">
                  PROMPT <span className="iris-italic lowercase font-normal ml-1">with</span>
                </span>
                <span className="block pl-8 sm:pl-14 mt-0.5">
                  <span className="iris-slash mr-2">//</span>LOCAL
                </span>
                <span className="block pl-14 sm:pl-24">PRECISION</span>
              </h1>
            </div>

            {/* Bottom-Right ( A ) Marker, Copy & Pill CTA */}
            <div
              className={`mt-6 md:mt-0 md:absolute md:right-12 lg:right-24 md:bottom-14 max-w-[290px] sm:max-w-[310px] text-left ${
                activeStage === 0 ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              data-interactive-surface="true"
            >
              <div className="font-mono-hud text-[12px] tracking-[0.16em] text-[#1A1B1C] mb-3">
                {STAGES[0].letter}
              </div>
              <p className="text-[13.5px] sm:text-[14.5px] leading-[1.52] text-[#353739] mb-5 m-0">
                Prompter v1 is a lightweight local model that turns vague wording into clear,
                directional prompts as you type—without leaving your laptop.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => scrollToStage(2)}
                  className="iris-pill px-6 py-2.5 cursor-pointer"
                >
                  See Examples
                </button>
                <button
                  type="button"
                  onClick={() => scrollToStage(1)}
                  className="font-mono-hud text-[11px] tracking-[0.1em] uppercase text-[#4A4C4E] hover:text-[#1A1B1C] bg-transparent border-0 px-2 py-2 cursor-pointer transition-colors"
                >
                  Explore AI ↓
                </button>
              </div>
            </div>

            {/* Bottom-Center Downward Scroll Indicator */}
            <button
              type="button"
              onClick={() => scrollToStage(1)}
              aria-label="Scroll to Iris Core"
              className={`hidden md:flex absolute bottom-7 left-1/2 -translate-x-1/2 w-8 h-8 items-center justify-center text-[#1A1B1C]/75 hover:text-[#1A1B1C] bg-transparent border-0 cursor-pointer scroll-arrow-bounce ${
                activeStage === 0 ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              data-interactive-surface="true"
            >
              ↓
            </button>
          </div>
        </section>

        {/* ================================================================
            STAGE ( B ) [ 002.004 ] — 360° Radial Iris Aperture & AI Core
           ================================================================ */}
        <section
          ref={(el) => {
            stageRefs.current[1] = el as HTMLDivElement | null
          }}
          aria-hidden={activeStage !== 1}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="absolute inset-0 z-30 pointer-events-none"
        >
          <div className="relative w-full h-full px-5 sm:px-11 pt-24 pb-16 sm:pb-12">
            {/* Middle-Left Editorial Headline & Copy (matching IRIS_AI State B) */}
            <div className="md:absolute md:left-11 md:top-1/2 md:-translate-y-1/2 max-w-[300px] sm:max-w-[320px]">
              <div className="font-mono-hud text-[11px] tracking-[0.16em] text-[#7D4D0B] mb-2.5">
                {STAGES[1].letter} // 509.9 MB · 8 MODES
              </div>
              <h2 className="iris-display text-[clamp(2rem,3.9vw,3.3rem)] uppercase mb-4">
                <span className="block">
                  START{' '}
                  <span className="iris-italic lowercase font-normal">prompting</span>
                </span>
                <span className="block">DIFFERENTLY</span>
              </h2>
              <p className="text-[13px] sm:text-[14px] leading-[1.55] text-[#2B2D2F] max-w-[275px] m-0">
                Prompter v1 doesn&apos;t just rewrite—it locks your code, paths, and intent while
                stripping filler inside a 509.9 MB offline footprint. Move across the iris to
                inspect each layer.
              </p>
            </div>

            {/* Bottom-Center CTA Pill (matching IRIS_AI State B) */}
            <div
              className={`hidden md:flex absolute bottom-12 left-1/2 -translate-x-1/2 ${
                activeStage === 1 ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              data-interactive-surface="true"
            >
              <button
                type="button"
                onClick={() => scrollToStage(2)}
                className="iris-pill px-7 py-3 cursor-pointer"
              >
                Try Live Examples
              </button>
            </div>
          </div>
        </section>

        {/* ================================================================
            STAGE ( C ) [ 003.004 ] — Interactive Prompt Sharpener & Modes
           ================================================================ */}
        <section
          ref={(el) => {
            stageRefs.current[2] = el as HTMLDivElement | null
          }}
          aria-hidden={activeStage !== 2}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center px-4 sm:px-10 md:pl-14 md:pr-32 py-20"
        >
          <div
            className={`w-full max-w-[820px] iris-card rounded-2xl p-5 sm:p-6 ${
              activeStage === 2 ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
            data-interactive-surface="true"
          >
            {/* Header row */}
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
              <div>
                <div className="font-mono-hud text-[11px] tracking-[0.14em] text-[#7D4D0B] mb-1">
                  {STAGES[2].letter} // LIVE DIFF ARCHIVE
                </div>
                <h2 className="iris-display text-[clamp(1.5rem,3vw,2.35rem)] uppercase m-0">
                  RAW <span className="iris-italic lowercase font-normal">thought</span>{' '}
                  <span className="iris-slash">//</span> SHARP PROMPT
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowUntunedBase((v) => !v)}
                aria-pressed={showUntunedBase}
                className={`font-mono-hud text-[10.5px] tracking-[0.1em] uppercase px-3 py-1.5 rounded-full border cursor-pointer transition-colors ${
                  showUntunedBase
                    ? 'bg-[#1A1B1C] text-[#F2F3F4] border-[#1A1B1C]'
                    : 'bg-transparent text-[#1A1B1C] border-[#1A1B1C]/35 hover:border-[#1A1B1C]'
                }`}
              >
                {showUntunedBase ? 'Showing Untuned Base' : 'Compare Untuned Base'}
              </button>
            </div>

            {/* Mode Selector Pills */}
            <div
              className="flex flex-wrap gap-1.5 mb-5"
              role="tablist"
              aria-label="Prompt rewrite examples"
            >
              {PROMPTER_EXAMPLES.map((ex) => {
                const isSelected = ex.id === selectedExample.id
                return (
                  <button
                    key={ex.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedExampleId(ex.id)}
                    className={`font-mono-hud text-[11px] tracking-[0.06em] px-3 py-1.5 rounded-full border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#1A1B1C] text-[#F2F3F4] border-[#1A1B1C]'
                        : 'bg-[#D4D6D7]/55 text-[#1A1B1C] border-[#1A1B1C]/20 hover:border-[#1A1B1C]/60'
                    }`}
                  >
                    {ex.tabLabel}
                  </button>
                )
              })}
            </div>

            {/* Before / After Diff Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Raw Draft */}
              <div className="rounded-xl bg-[#D4D6D7]/65 border border-[#1A1B1C]/14 p-4 flex flex-col justify-between">
                <div>
                  <div className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#4A4C4E] mb-2">
                    RAW_DRAFT // INPUT
                  </div>
                  <p className="text-[14px] sm:text-[15px] leading-[1.55] text-[#1A1B1C] m-0">
                    {renderWithProtectedTokens(
                      selectedExample.input,
                      selectedExample.protectedTokens,
                    )}
                  </p>
                </div>

                {showUntunedBase && (
                  <div className="mt-3.5 pt-3 border-t border-[#1A1B1C]/14">
                    <div className="font-mono-hud text-[10px] tracking-[0.12em] uppercase text-[#7D4D0B] mb-1">
                      UNTUNED_BASE // BEFORE TRAINING
                    </div>
                    <p className="text-[12px] leading-[1.48] text-[#4A4C4E] m-0 line-clamp-3">
                      {selectedExample.beforeBase}
                    </p>
                  </div>
                )}
              </div>

              {/* Upgraded Output */}
              <div className="rounded-xl bg-[#1A1B1C] text-[#F2F3F4] p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#E6A84C]">
                      PROMPTER_V1 // {selectedExample.mode.toUpperCase()}
                    </span>
                    {selectedExample.protectedTokens.length > 0 && (
                      <span className="font-mono-hud text-[10px] tracking-[0.08em] text-[#D4D6D7]/80">
                        {selectedExample.protectedTokens.length} LOCKED
                      </span>
                    )}
                  </div>
                  <p className="text-[14px] sm:text-[15px] leading-[1.55] text-[#F2F3F4] m-0">
                    {renderWithProtectedTokens(
                      selectedExample.afterPrompter,
                      selectedExample.protectedTokens,
                    )}
                  </p>
                </div>

                <div className="mt-3.5 pt-3 border-t border-white/12 flex flex-wrap gap-1.5">
                  {selectedExample.upgradeHighlights.map((item) => (
                    <span
                      key={item}
                      className="font-mono-hud text-[10px] tracking-[0.04em] px-2 py-0.5 rounded bg-white/10 text-[#F2F3F4]/90"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            STAGE ( D ) [ 004.004 ] — Verified Benchmarks & Local Ollama Setup
           ================================================================ */}
        <section
          ref={(el) => {
            stageRefs.current[3] = el as HTMLDivElement | null
          }}
          aria-hidden={activeStage !== 3}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="absolute inset-0 z-30 pointer-events-none flex flex-col items-center justify-center px-4 sm:px-10 md:pl-14 md:pr-32 py-20"
        >
          <div className="w-full max-w-[820px]">
            <div className="text-center mb-5">
              <div className="inline-block iris-glass rounded-2xl px-6 py-3">
                <div className="font-mono-hud text-[10.5px] tracking-[0.16em] text-[#7D4D0B] mb-1">
                  {STAGES[3].letter} // 100% OFFLINE · OLLAMA READY
                </div>
                <h2 className="iris-display text-[clamp(1.85rem,4vw,3.15rem)] uppercase m-0">
                  RUN <span className="iris-italic lowercase font-normal">your AI</span>{' '}
                  <span className="iris-slash">//</span> LOCALLY
                </h2>
              </div>
            </div>

            <div
              className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${
                activeStage === 3 ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              data-interactive-surface="true"
            >
              {/* Verified Benchmarks Card */}
              <div className="iris-card rounded-2xl p-5">
                <div className="font-mono-hud text-[10.5px] tracking-[0.14em] uppercase text-[#4A4C4E] mb-3">
                  HELD-OUT EVAL // 250 PROMPTS
                </div>
                <div className="divide-y divide-[#1A1B1C]/12">
                  {BENCHMARK_ROWS.map((row) => (
                    <div
                      key={row.metric}
                      className="py-2.5 flex items-center justify-between gap-2 text-[13px]"
                    >
                      <span className="font-medium text-[#1A1B1C]">{row.metric}</span>
                      <div className="flex items-center gap-2.5 font-mono-hud text-[11.5px]">
                        <span className="text-[#5C5F62] line-through">{row.before}</span>
                        <span className="font-semibold text-[#1A1B1C]">{row.after}</span>
                        <span className="px-1.5 py-0.5 rounded bg-[#1A1B1C] text-[#FFE37A] text-[10px]">
                          {row.delta}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#1A1B1C]/12 font-mono-hud text-[10.5px] text-[#4A4C4E]">
                  2,250 pairs · 12 LoRA layers · 509.9 MB Q4_K_M
                </div>
              </div>

              {/* 3-Step Ollama Local Setup Card */}
              <div className="iris-card rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono-hud text-[10.5px] tracking-[0.14em] uppercase text-[#4A4C4E]">
                      LOCAL OLLAMA DEPLOY
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySetup}
                      className="inline-flex items-center gap-1.5 font-mono-hud text-[10.5px] tracking-[0.08em] uppercase px-2.5 py-1 rounded-full border border-[#1A1B1C]/35 text-[#1A1B1C] hover:bg-[#1A1B1C] hover:text-[#F2F3F4] bg-transparent cursor-pointer transition-colors"
                    >
                      {copiedSetup ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedSetup ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="rounded-xl bg-[#1A1B1C] text-[#F2F3F4] p-3.5 font-mono-hud text-[11px] leading-[1.7]">
                    {OLLAMA_SETUP_COMMANDS.map((cmd, idx) => (
                      <div key={cmd} className="break-all">
                        <span className="text-[#E6A84C] mr-2">0{idx + 1}</span>
                        <span>{cmd}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <a
                    href="https://github.com/Zefa77/vocab-ai"
                    target="_blank"
                    rel="noreferrer"
                    className="iris-pill-solid px-6 py-2.5 no-underline inline-flex items-center gap-1.5"
                  >
                    <span>Get Prompter v1</span>
                    <span>↗</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => scrollToStage(0)}
                    className="font-mono-hud text-[11px] tracking-[0.1em] uppercase text-[#4A4C4E] hover:text-[#1A1B1C] bg-transparent border-0 cursor-pointer"
                  >
                    Back to Top ↑
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

export default App
