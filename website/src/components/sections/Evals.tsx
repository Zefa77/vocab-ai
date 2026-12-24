import { useRef, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import { Headline } from '@/components/ui/Headline'
import { useInView, useScrollProgress } from '@/lib/hooks'

/**
 * PHASE III — giant 3D-extruded letters sweeping across on scroll
 * ("BEHIND EVERY WORD, ANOTHER DIMENSION" — mirrors MatrixPay's "NUMBERS").
 */
export function DepthBand() {
  const wrap = useRef<HTMLDivElement>(null)
  const word = useRef<HTMLDivElement>(null)
  const [capRef, inView] = useInView<HTMLDivElement>(0.4)

  useScrollProgress(wrap, (p) => {
    if (!word.current) return
    const x = 35 - p * 90
    const ry = -18 + p * 36
    word.current.style.transform = `translate3d(${x}%, 0, 0) rotateY(${ry}deg)`
  })

  return (
    <section ref={wrap} className="relative h-[180vh] bg-ink" aria-label="Depth">
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden" style={{ perspective: '1000px' }}>
        <div
          ref={word}
          className="display select-none whitespace-nowrap text-[clamp(6rem,18vw,17rem)] leading-none tracking-[0.06em] will-change-transform"
          style={{
            color: '#19221e',
            WebkitTextStroke: '1px rgba(145,255,205,0.45)',
            textShadow:
              '1px 1px 0 #103526, 2px 2px 0 #0d2e21, 3px 3px 0 #0a271c, 4px 4px 0 #082017, 5px 5px 0 #061a12, 6px 6px 0 #05150f, 8px 10px 24px rgba(0,0,0,0.9)',
          }}
        >
          PRECISION
        </div>
        <div ref={capRef} className={`${inView ? 'is-in' : ''} mx-auto mt-10 w-full max-w-[1440px] px-6 sm:px-10 lg:px-[5.5%]`}>
          <div className="mono fade-up text-[10px] text-mint/70">Phase III — Depth</div>
          <h3 className="mt-3 text-[clamp(1.8rem,3.4vw,3rem)] font-medium leading-[1.08] text-white">
            <span className="reveal-line">
              <span>Behind every word,</span>
            </span>
            <span className="reveal-line">
              <span className="accent" style={{ ['--d' as string]: '100ms' }}>
                another dimension.
              </span>
            </span>
          </h3>
        </div>
      </div>
    </section>
  )
}

interface Bar {
  key: string
  label: string
  before: number
  after: number
  unit: string
  note: string
  max: number
  higherBetter: boolean
}

const BARS: Bar[] = [
  { key: 'tokens', label: 'Tokens kept', before: 44.4, after: 100.0, unit: '%', note: 'Code, paths, URLs & quotes preserved byte-for-byte.', max: 100, higherBetter: true },
  { key: 'ppl', label: 'Perplexity', before: 22.23, after: 9.99, unit: '', note: '55.1% lower validation perplexity after 2 LoRA epochs.', max: 25, higherBetter: false },
  { key: 'loss', label: 'Val loss', before: 3.1, after: 2.3, unit: '', note: 'Dropped from 3.1016 → 2.3010 across 250 held-out checks.', max: 3.6, higherBetter: false },
  { key: 'words', label: 'Avg words', before: 49.9, after: 27.8, unit: 'w', note: '44.3% tighter output — says more in half the tokens.', max: 60, higherBetter: false },
  { key: 'filler', label: 'Filler-free', before: 100, after: 100, unit: '%', note: 'Zero “Sure! Here is your prompt:” preambles.', max: 100, higherBetter: true },
  { key: 'weak', label: 'No weak words', before: 100, after: 100, unit: '%', note: 'Hedges and vague fillers eliminated across all 8 modes.', max: 100, higherBetter: true },
]

/** 03 — EVAL INTELLIGENCE (interactive bar chart of real before/after evals). */
export function Evals() {
  const [which, setWhich] = useState<'after' | 'before'>('after')
  const [picked, setPicked] = useState(0)
  const [ref, inView] = useInView<HTMLElement>(0.25)
  const b = BARS[picked]

  return (
    <section id="evals" ref={ref} className="relative bg-ink py-28">
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-[5.5%]">
        <Headline kicker="03 — Eval intelligence" icon={<BarChart3 size={13} />} title={['See beyond', 'the weights.']} />

        <div className="mt-16 grid gap-12 lg:grid-cols-[0.85fr_1.4fr] lg:items-end">
          {/* Left readout */}
          <div>
            <div className="mono text-[9.5px] text-white/40">Eval v2 · {which === 'after' ? 'LoRA tuned' : 'Base Qwen 0.8B'}</div>
            <div className="mt-2 text-[clamp(3.2rem,5.5vw,4.8rem)] font-semibold leading-none tabular-nums text-white">
              {which === 'after' ? '100.0%' : '44.4%'}
            </div>
            <div className="mono mt-2 text-[10px] text-mint">
              {which === 'after' ? '+55.6 pt vs untuned base · 250 val pairs' : 'Untuned base drops half of protected tokens'}
            </div>

            <div className="mt-6 inline-flex rounded-full border border-white/10 bg-white/[0.03] p-1">
              {(['before', 'after'] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setWhich(k)}
                  className={`mono rounded-full px-3.5 py-1.5 text-[9.5px] transition-colors ${
                    which === k ? 'bg-mint/20 text-mint' : 'text-white/45 hover:text-white'
                  }`}
                >
                  {k === 'after' ? 'Prompter v1' : 'Base 0.8B'}
                </button>
              ))}
            </div>

            <div className="mt-8 space-y-4 border-t border-white/[0.07] pt-6">
              {[
                ['Val perplexity', '22.23 → 9.99', '-55.1%'],
                ['Val loss', '3.10 → 2.30', '-0.80'],
                ['Avg output', '49.9 → 27.8w', '-44.3%'],
              ].map(([k, v, d]) => (
                <div key={k} className="flex items-center justify-between text-[13px]">
                  <span className="text-white/50">{k}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-white/80">{v}</span>
                    <span className="mono text-[9.5px] text-mint">{d}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive bars */}
          <div>
            <div className="mono mb-6 flex items-center justify-between text-[9.5px] text-white/45">
              <span>Benchmark breakdown · tap a bar</span>
              <span className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 bg-mint" /> {which === 'after' ? 'Tuned' : 'Base'}
                </span>
                <span className="flex items-center gap-1.5 text-white/40">
                  <span className="inline-block h-px w-3 bg-white/45" /> {which === 'after' ? 'Base' : 'Tuned'}
                </span>
              </span>
            </div>

            <div className="grid h-[300px] grid-cols-6 items-end gap-3 border-b border-white/10 pb-2 sm:gap-5">
              {BARS.map((bar, i) => {
                const val = which === 'after' ? bar.after : bar.before
                const refVal = which === 'after' ? bar.before : bar.after
                const hPct = Math.max(10, (val / bar.max) * 100)
                const refPct = Math.max(10, (refVal / bar.max) * 100)
                const active = i === picked
                return (
                  <button
                    key={bar.key}
                    onClick={() => setPicked(i)}
                    className="group relative flex h-full flex-col justify-end text-left"
                  >
                    {/* comparison marker */}
                    <span
                      className="pointer-events-none absolute inset-x-0 border-t border-dashed border-white/35 transition-all duration-700"
                      style={{ bottom: `${inView ? refPct : 0}%` }}
                    />
                    <span className="mono mb-2 block text-center text-[9.5px] tabular-nums text-white/65">
                      {val}
                      {bar.unit}
                    </span>
                    <div
                      className="relative w-full rounded-t-sm transition-all duration-700"
                      style={{
                        height: `${inView ? hPct : 4}%`,
                        transitionTimingFunction: 'var(--ease-out)',
                        background: active
                          ? 'linear-gradient(180deg, #d8ffed 0%, #5ef2b0 55%, #124230 100%)'
                          : 'linear-gradient(180deg, rgba(94,242,176,0.45) 0%, rgba(18,52,39,0.5) 100%)',
                        boxShadow: active ? '0 0 36px -6px rgba(94,242,176,0.55)' : 'none',
                      }}
                    />
                  </button>
                )
              })}
            </div>
            <div className="mt-3 grid grid-cols-6 gap-3 sm:gap-5">
              {BARS.map((bar, i) => (
                <button
                  key={bar.key}
                  onClick={() => setPicked(i)}
                  className={`mono text-center text-[8.5px] transition-colors ${i === picked ? 'text-mint' : 'text-white/40 hover:text-white/75'}`}
                >
                  {bar.label}
                </button>
              ))}
            </div>

            <div className="mt-6 rounded-xl border border-white/[0.08] bg-white/[0.02] px-5 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[14px] font-semibold text-white">
                  {b.label}: {b.before}
                  {b.unit} → {b.after}
                  {b.unit}
                </span>
                <span className="mono text-[9px] text-mint">Verified on eval_comparison_v2.json</span>
              </div>
              <p className="mt-1 text-[13px] text-white/55">{b.note}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
