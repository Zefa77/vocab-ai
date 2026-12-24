import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy, Sparkles } from 'lucide-react'
import { AITelemetryOverlay } from '@/components/AITelemetryOverlay'
import { HeroLiveTicker } from '@/components/HeroLiveTicker'
import { PersistentHud } from '@/components/PersistentHud'
import { PrompterIrisCanvas } from '@/components/PrompterIrisCanvas'
import type { ScrollMotionState } from '@/components/PrompterIrisCanvas'
import {
  BENCHMARK_ROWS,
  OLLAMA_SETUP_COMMANDS,
  PROMPTER_EXAMPLES,
} from '@/data/prompterData'
import type { ExampleMode, StageIndex } from '@/data/prompterData'
import { simulateLiveSharpener } from '@/lib/liveSharpener'

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function renderWithProtectedTokens(text: string, tokens: string[], variant: 'light' | 'dark') {
  if (!tokens.length) return text
  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const regex = new RegExp(`(${escaped.join('|')})`, 'g')
  const parts = text.split(regex)
  const badgeClass =
    variant === 'light'
      ? 'font-mono-hud text-[0.88em] font-semibold px-2 py-0.5 rounded-md bg-[#FFF3D6] text-[#8C4D06] border border-[#E59A2B]/70 shadow-[0_1px_4px_rgba(180,105,14,0.16)]'
      : 'font-mono-hud text-[0.88em] font-semibold px-2 py-0.5 rounded-md bg-[#E59A2B]/24 text-[#FFE6A3] border border-[#E59A2B]/70 shadow-[0_0_12px_rgba(229,154,43,0.26)]'

  return parts.map((part, idx) =>
    tokens.includes(part) ? (
      <mark key={idx} className={badgeClass}>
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
  const [selectedExampleId, setSelectedExampleId] = useState<string>(PROMPTER_EXAMPLES[0].id)
  const [customDraft, setCustomDraft] = useState<string>('')
  const [isCustomMode, setIsCustomMode] = useState(false)
  const [showUntunedBase, setShowUntunedBase] = useState(false)
  const [copiedSetup, setCopiedSetup] = useState(false)
  const [copiedOutput, setCopiedOutput] = useState(false)

  const activeStageRef = useRef<StageIndex>(0)

  const scrollToStage = useCallback((index: StageIndex) => {
    const track = trackRef.current
    if (!track) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const maxScroll = Math.max(track.offsetHeight - window.innerHeight, 1)
    const targetY = track.offsetTop + (index / 3) * maxScroll
    window.scrollTo({ top: targetY, behavior: reduced ? 'auto' : 'smooth' })
  }, [])

  // 400vh scroll-scrubbed choreography (zero per-frame React re-renders + idle-skip)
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
    let lastAppliedLerped = -1

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const state = scrollMotionRef.current
      const alpha = reducedMotion ? 1 : 1 - Math.exp(-9 * dt)
      const prev = state.lerped
      state.lerped =
        Math.abs(state.raw - prev) < 0.0001 ? state.raw : prev + (state.raw - prev) * alpha
      state.velocity = (state.lerped - prev) / Math.max(dt, 0.001)
      state.stageFloat = state.lerped * 3

      // Idle-skip DOM style writes when scroll is stationary
      if (Math.abs(state.lerped - lastAppliedLerped) > 0.00005) {
        lastAppliedLerped = state.lerped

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

        const current = activeStageRef.current
        const rounded = clamp(Math.round(state.stageFloat), 0, 3) as StageIndex
        if (rounded !== current && Math.abs(state.stageFloat - current) > 0.54) {
          activeStageRef.current = rounded
          setActiveStage(rounded)
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    const startLoop = () => {
      if (rafId !== 0) return
      lastTime = performance.now()
      rafId = requestAnimationFrame(tick)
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
      window.removeEventListener('scroll', syncRawScroll)
      window.removeEventListener('resize', syncRawScroll)
      reducedQuery.removeEventListener('change', onMotionChange)
    }
  }, [])

  // Keyboard stage navigation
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

  const activeMode: ExampleMode = selectedExample.mode
  const liveResult = isCustomMode ? simulateLiveSharpener(customDraft, activeMode) : null
  const displayedOutput = liveResult ? liveResult.upgraded : selectedExample.afterPrompter
  const displayedTokens = liveResult ? liveResult.protectedTokens : selectedExample.protectedTokens
  const displayedHighlights = liveResult ? liveResult.highlights : selectedExample.upgradeHighlights

  const handleCopyOutput = async () => {
    try {
      await navigator.clipboard.writeText(displayedOutput)
      setCopiedOutput(true)
      window.setTimeout(() => setCopiedOutput(false), 1800)
    } catch {
      // Clipboard blocked; ignore gracefully
    }
  }

  const handleCopySetup = async () => {
    try {
      await navigator.clipboard.writeText(OLLAMA_SETUP_COMMANDS.join('\n'))
      setCopiedSetup(true)
      window.setTimeout(() => setCopiedSetup(false), 2000)
    } catch {
      // Clipboard blocked; ignore gracefully
    }
  }

  return (
    <main ref={trackRef} className="relative h-[400vh] bg-[#DDDFDD] text-[#221D19]">
      <div className="sticky top-0 h-[100dvh] w-full overflow-hidden">
        {/* Layer 0: Optimized 60fps 3D Optical Fiber -> Iris -> Halo -> Dial Canvas */}
        <PrompterIrisCanvas scrollMotionRef={scrollMotionRef} className="z-0" />

        {/* Layer 1: Soft architectural edge vignette */}
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none stage-vignette z-10"
        />

        {/* Layer 2: Large Glowing On-Strand Hotspots & Info Cards */}
        <AITelemetryOverlay activeStage={activeStage} />

        {/* Layer 3: Sleek Wordmark + Single Centered Floating Top Nav */}
        <PersistentHud activeStage={activeStage} onSelectStage={scrollToStage} />

        {/* ================================================================
            STAGE ( A ) — Overview & Optical Fiber Bundle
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
          <div className="relative w-full h-full px-5 sm:px-11 pt-28 pb-12 flex flex-col justify-between md:block">
            {/* Mid-Left Flowing Gradient Headline (moved up to anchor the open left space) */}
            <div className="mt-4 md:mt-0 md:absolute md:left-11 md:top-[30%] max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF9F6]/85 border border-[#E59A2B]/45 px-3.5 py-1 mb-4 shadow-[0_4px_14px_-6px_rgba(180,105,14,0.22)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E59A2B]" />
                <span className="font-mono-hud text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8C4D06]">
                  100% Local Prompt Sharpener
                </span>
              </div>
              <h1 className="iris-display prompter-gradient-text text-[clamp(2.6rem,5.4vw,4.75rem)] m-0">
                <span className="block">Sharpen Every</span>
                <span className="block">Prompt with</span>
                <span className="block">Local Precision.</span>
              </h1>
            </div>

            {/* Upper-Right Value-Prop Card + Live Prompt Sharpener Preview + CTAs */}
            <div
              className={`mt-5 md:mt-0 md:absolute md:right-11 md:top-[19%] max-w-[410px] iris-glass rounded-2xl p-5 sm:p-6 text-left ${
                activeStage === 0 ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              data-interactive-surface="true"
            >
              <p className="text-[16px] sm:text-[17px] font-medium leading-[1.52] text-[#221D19] mb-4 m-0">
                <strong className="font-bold text-[#241B14] underline decoration-[#E59A2B] decoration-2 underline-offset-4">
                  Prompter v1
                </strong>{' '}
                is a lightweight local model that turns vague wording into clear, directional
                prompts as you type—without leaving your laptop.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => scrollToStage(2)}
                  className="iris-cta-primary px-6 py-2.5 cursor-pointer"
                >
                  Try Live Sharpener
                </button>
                <button
                  type="button"
                  onClick={() => scrollToStage(1)}
                  className="iris-cta-explore px-5 py-2.5 cursor-pointer"
                >
                  <span className="iris-cta-explore-text">Explore AI ↓</span>
                </button>
              </div>
              <HeroLiveTicker onTryLive={() => scrollToStage(2)} />
            </div>

            {/* Bottom-Center Downward Scroll Indicator */}
            <button
              type="button"
              onClick={() => scrollToStage(1)}
              aria-label="Scroll to Iris Core"
              className={`hidden md:flex absolute bottom-6 left-1/2 -translate-x-1/2 w-9 h-9 rounded-full items-center justify-center text-[#534940] hover:text-[#221D19] bg-[#FAF9F6]/85 border border-[#241B14]/12 shadow-sm cursor-pointer scroll-arrow-bounce ${
                activeStage === 0 ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              data-interactive-surface="true"
            >
              ↓
            </button>
          </div>
        </section>

        {/* ================================================================
            STAGE ( B ) — 360° Radial Iris Core
           ================================================================ */}
        <section
          ref={(el) => {
            stageRefs.current[1] = el as HTMLDivElement | null
          }}
          aria-hidden={activeStage !== 1}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="absolute inset-0 z-30 pointer-events-none"
        >
          <div className="relative w-full h-full px-5 sm:px-11 pt-28 pb-12">
            {/* Middle-Left Larger Brand Badge + Flowing Gradient Headline + Popping Copy */}
            <div className="md:absolute md:left-11 md:top-1/2 md:-translate-y-1/2 max-w-[430px] iris-glass rounded-2xl p-5 sm:p-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF3D6] border border-[#E59A2B]/55 px-3.5 py-1 mb-3.5 shadow-[0_4px_14px_-6px_rgba(180,105,14,0.3)]">
                <span className="h-2 w-2 rounded-full bg-[#E59A2B]" />
                <span className="font-display text-[13px] font-bold tracking-[0.03em] text-[#8C4D06]">
                  Prompter v1
                </span>
                <span className="font-mono-hud text-[11px] font-medium text-[#534940]">
                  · 509.9 MB · 8 Modes
                </span>
              </div>

              <h2 className="iris-display prompter-gradient-text text-[clamp(2.2rem,4vw,3.4rem)] mb-3.5 m-0">
                <span className="block">Start Prompting</span>
                <span className="block">Differently.</span>
              </h2>

              <p className="text-[15.5px] sm:text-[17px] font-medium leading-[1.52] text-[#221D19] m-0">
                <strong className="font-bold text-[#241B14]">Prompter v1</strong> locks your code,
                file paths, and intent while stripping filler inside a{' '}
                <span className="font-semibold text-[#8C4D06]">509.9 MB</span> offline footprint.
                Hover or click any glowing orb on the iris to inspect each layer.
              </p>
            </div>

            {/* Bottom-Center CTA Pill */}
            <div
              className={`hidden md:flex absolute bottom-9 left-1/2 -translate-x-1/2 ${
                activeStage === 1 ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              data-interactive-surface="true"
            >
              <button
                type="button"
                onClick={() => scrollToStage(2)}
                className="iris-cta-primary px-7 py-3 cursor-pointer"
              >
                Try Live Examples
              </button>
            </div>
          </div>
        </section>

        {/* ================================================================
            STAGE ( C ) — Interactive Prompt Sharpener & Mode Examples
           ================================================================ */}
        <section
          ref={(el) => {
            stageRefs.current[2] = el as HTMLDivElement | null
          }}
          aria-hidden={activeStage !== 2}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center px-4 sm:px-10 pt-24 pb-8"
        >
          <div
            className={`w-full max-w-[860px] iris-card rounded-2xl p-5 sm:p-7 ${
              activeStage === 2 ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
            data-interactive-surface="true"
          >
            {/* Header Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="font-mono-hud text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8C4D06] mb-1">
                  Live Diff Archive · 8 Precision Modes
                </div>
                <h2 className="iris-display prompter-gradient-text text-[clamp(1.65rem,3vw,2.45rem)] m-0">
                  Raw Thought to Sharp Prompt
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!isCustomMode) {
                      setCustomDraft(selectedExample.input)
                      setIsCustomMode(true)
                    } else {
                      setIsCustomMode(false)
                    }
                  }}
                  className={`pressable inline-flex items-center gap-1.5 font-display text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full border cursor-pointer ${
                    isCustomMode
                      ? 'bg-[#E59A2B] text-[#1F150E] border-[#B4690E]/50'
                      : 'bg-[#FFF3D6] text-[#8C4D06] border-[#E59A2B]/60 hover:bg-[#E59A2B]/25'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {isCustomMode ? 'Typing Live' : 'Type Your Own'}
                </button>
                {!isCustomMode && (
                  <button
                    type="button"
                    onClick={() => setShowUntunedBase((v) => !v)}
                    aria-pressed={showUntunedBase}
                    className={`pressable font-display text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full border cursor-pointer ${
                      showUntunedBase
                        ? 'bg-[#241B14] text-[#FFF3D6] border-[#E59A2B]/60'
                        : 'bg-[#FAF9F6] text-[#8C4D06] border-[#E59A2B]/55 hover:bg-[#FFF3D6]/75'
                    }`}
                  >
                    {showUntunedBase ? 'Showing Untuned Base' : 'Compare Untuned Base'}
                  </button>
                )}
              </div>
            </div>

            {/* Popping Mode Selector Pills */}
            <div
              className="flex flex-wrap gap-2 mb-5"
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
                    onClick={() => {
                      setSelectedExampleId(ex.id)
                      setIsCustomMode(false)
                    }}
                    className={`pressable inline-flex items-center gap-1.5 font-display text-[13px] sm:text-[13.5px] font-semibold px-4 py-1.5 rounded-full border cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-br from-[#E59A2B] to-[#C97A14] text-[#1F150E] border-[#B4690E]/50 shadow-[0_6px_18px_-4px_rgba(180,105,14,0.45),inset_0_1px_0_rgba(255,243,214,0.6)]'
                        : 'bg-[#F3F0EA] text-[#463B32] border-[#241B14]/12 hover:bg-[#FFF3D6]/80 hover:border-[#E59A2B]/60 hover:text-[#241B14]'
                    }`}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[#241B14]"
                      />
                    )}
                    <span>{ex.tabLabel}</span>
                  </button>
                )
              })}
            </div>

            {/* Before / After Diff Grid — fixed height on desktop so switching tabs never resizes the card */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Raw Draft (clickable preset OR live editable playground) */}
              <div className="rounded-xl bg-[#F3F0EA] border border-[#241B14]/12 p-4 sm:p-5 flex flex-col justify-between min-h-[240px] md:h-[310px] overflow-y-auto">
                <div className="flex flex-col h-full">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="font-mono-hud text-[10.5px] font-semibold tracking-[0.12em] uppercase text-[#7A6F65]">
                      {isCustomMode ? 'Live Draft · Edit Below' : 'Raw Draft'}
                    </span>
                    {isCustomMode && (
                      <span className="font-mono-hud text-[10px] text-[#8C4D06]">
                        Wrap code in `backticks` to lock
                      </span>
                    )}
                  </div>

                  {isCustomMode ? (
                    <textarea
                      value={customDraft}
                      onChange={(e) => setCustomDraft(e.target.value)}
                      placeholder="Try: can u plz make `checkout.ts` faster when hitting https://api.stripe.com/v1"
                      aria-label="Type your own draft prompt"
                      className="w-full flex-1 resize-none bg-transparent border-0 p-0 text-[15px] sm:text-[16px] leading-[1.58] text-[#221D19] placeholder:text-[#7A6F65] focus:outline-none"
                    />
                  ) : (
                    <p className="text-[15px] sm:text-[16px] leading-[1.58] text-[#221D19] m-0">
                      {renderWithProtectedTokens(
                        selectedExample.input,
                        selectedExample.protectedTokens,
                        'light',
                      )}
                    </p>
                  )}
                </div>

                {!isCustomMode && showUntunedBase && (
                  <div className="mt-4 pt-3 border-t border-[#241B14]/12">
                    <div className="font-mono-hud text-[10.5px] font-semibold tracking-[0.1em] uppercase text-[#B4690E] mb-1">
                      Untuned Base (Before Training)
                    </div>
                    <p className="text-[13px] leading-[1.5] text-[#534940] m-0 line-clamp-4">
                      {selectedExample.beforeBase}
                    </p>
                  </div>
                )}
              </div>

              {/* Prompter v1 Upgraded Output (Warm Espresso-Bronze) */}
              <div className="rounded-xl iris-espresso text-[#FAF6F0] p-4 sm:p-5 flex flex-col justify-between min-h-[240px] md:h-[310px] overflow-y-auto">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="font-mono-hud text-[10.5px] font-semibold tracking-[0.12em] uppercase text-[#F4B854]">
                      Prompter v1 · {activeMode}
                    </span>
                    <div className="flex items-center gap-2">
                      {displayedTokens.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E59A2B]/22 border border-[#E59A2B]/55 px-2.5 py-0.5 font-mono-hud text-[10.5px] font-semibold text-[#FFE4A0]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#FFE4A0]" />
                          {displayedTokens.length} Protected
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={handleCopyOutput}
                        aria-label="Copy sharpened prompt"
                        className="pressable inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 px-2 py-0.5 font-mono-hud text-[10px] text-[#FAF6F0] cursor-pointer"
                      >
                        {copiedOutput ? <Check className="w-3 h-3 text-[#FFE4A0]" /> : <Copy className="w-3 h-3" />}
                        {copiedOutput ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                  <p className="text-[15px] sm:text-[16px] leading-[1.58] text-[#FAF6F0] m-0">
                    {renderWithProtectedTokens(displayedOutput, displayedTokens, 'dark')}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#E59A2B]/20 flex flex-wrap gap-1.5">
                  {displayedHighlights.map((item) => (
                    <span
                      key={item}
                      className="font-mono-hud text-[10.5px] px-2.5 py-1 rounded-md bg-[#FFF3D6]/10 border border-[#E59A2B]/28 text-[#F7E7CE]"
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
            STAGE ( D ) — Held-Out Eval Stat Tiles & Local Ollama Setup
           ================================================================ */}
        <section
          ref={(el) => {
            stageRefs.current[3] = el as HTMLDivElement | null
          }}
          aria-hidden={activeStage !== 3}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="absolute inset-0 z-30 pointer-events-none flex flex-col items-center justify-center px-4 sm:px-10 pt-24 pb-8"
        >
          <div className="w-full max-w-[860px]">
            <div className="text-center mb-5">
              <div className="inline-block iris-glass rounded-2xl px-7 py-3.5">
                <div className="font-mono-hud text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8C4D06] mb-1">
                  100% Offline · Ollama Ready
                </div>
                <h2 className="iris-display prompter-gradient-text text-[clamp(1.9rem,3.8vw,3.1rem)] m-0">
                  Run Your AI Locally
                </h2>
              </div>
            </div>

            <div
              className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${
                activeStage === 3 ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              data-interactive-surface="true"
            >
              {/* Left Card: 2x2 Popping Held-Out Eval Stat Tiles */}
              <div className="iris-card rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <span className="font-mono-hud text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8C4D06]">
                      Held-Out Eval · 250 Prompts
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {BENCHMARK_ROWS.map((row) => (
                      <div
                        key={row.metric}
                        className={`rounded-xl p-3.5 flex flex-col justify-between gap-2 border transition-colors ${
                          row.featured
                            ? 'bg-gradient-to-br from-[#FFF8E8] to-[#F4F1EB] border-[#E59A2B]/55'
                            : 'bg-[#F4F1EB] border-[#241B14]/10 hover:border-[#E59A2B]/55'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <span className="font-display text-[12px] font-semibold text-[#534940] leading-tight">
                            {row.metric}
                          </span>
                          <span className="shrink-0 rounded-full bg-[#FFF3D6] border border-[#E59A2B]/60 px-2 py-0.5 font-mono-hud text-[10px] font-semibold text-[#8C4D06]">
                            {row.delta}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono-hud text-[11.5px] text-[#8A7E74] line-through">
                            {row.before}
                          </span>
                          <span className="text-[#E59A2B] text-xs font-bold">→</span>
                          <span className="font-display text-[22px] sm:text-[24px] font-bold tracking-[-0.02em] text-[#241B14] leading-none">
                            {row.after}
                          </span>
                        </div>

                        <div className="h-1.5 rounded-full bg-[#241B14]/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#B4690E] to-[#E59A2B]"
                            style={{ width: `${row.fillPct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {['2,250 pairs', '12 LoRA layers', '509.9 MB Q4_K_M'].map((chip) => (
                    <span
                      key={chip}
                      className="font-mono-hud text-[10.5px] font-medium px-2.5 py-1 rounded-md bg-[#F3F0EA] border border-[#241B14]/10 text-[#534940]"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>

              {/* Right Card: Local Ollama Deploy */}
              <div className="iris-card rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <span className="font-mono-hud text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8C4D06]">
                      Local Ollama Deploy
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySetup}
                      className="inline-flex items-center gap-1.5 font-display text-[12px] font-semibold px-3 py-1 rounded-full bg-[#FFF3D6] border border-[#E59A2B]/60 text-[#8C4D06] hover:bg-[#E59A2B] hover:text-[#1F150E] cursor-pointer transition-colors"
                    >
                      {copiedSetup ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedSetup ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="rounded-xl iris-espresso text-[#FAF6F0] p-4 font-mono-hud text-[11.5px] sm:text-[12px] leading-[1.85]">
                    {OLLAMA_SETUP_COMMANDS.map((cmd, idx) => (
                      <div key={cmd} className="break-all">
                        <span className="text-[#E59A2B] font-semibold mr-2.5 select-none">
                          0{idx + 1}
                        </span>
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
                    className="iris-cta-primary px-6 py-2.5 no-underline inline-flex items-center gap-1.5"
                  >
                    <span>Get Prompter v1</span>
                    <span>↗</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => scrollToStage(0)}
                    className="font-display text-[13px] font-semibold text-[#534940] hover:text-[#8C4D06] bg-transparent border-0 cursor-pointer transition-colors"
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
