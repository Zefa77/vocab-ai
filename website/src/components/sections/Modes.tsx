import { useState } from 'react'
import { Orbit } from 'lucide-react'
import { Headline } from '@/components/ui/Headline'

interface Mode {
  code: string
  name: string
  tagline: string
  tone: string
  compression: string
  sampleIn: string
  sampleOut: string
}

const MODES: Mode[] = [
  {
    code: 'NRM',
    name: 'Normal',
    tagline: 'Everyday clarity',
    tone: 'Direct & natural',
    compression: '~1.3×',
    sampleIn: 'can u plz fix the login thing in `auth.ts` its kinda weird',
    sampleOut: 'Fix the login flow in `auth.ts` by correcting form validation, password comparison, and redirect logic.',
  },
  {
    code: 'ADV',
    name: 'Advanced',
    tagline: 'High-leverage framing',
    tone: 'Structured & concrete',
    compression: 'Expanded',
    sampleIn: 'make a cool hover animation on the pricing cards so it feels alive',
    sampleOut: 'Animate pricing cards with a 120ms staggered hover lift (`translateY(-12px)`, `scale(1.02)`) and clear `:focus-visible` ring.',
  },
  {
    code: 'TCH',
    name: 'Technical',
    tagline: 'Systems & edge cases',
    tone: 'Engineering spec',
    compression: 'Detailed',
    sampleIn: 'make `src/api/search.ts` faster when lots of people hit https://api.example.com/v2',
    sampleOut: 'Optimize `src/api/search.ts` for https://api.example.com/v2 with a bounded queue, exponential backoff, `AbortController`, and batching.',
  },
  {
    code: 'CNC',
    name: 'Concise',
    tagline: 'Zero wasted syllables',
    tone: 'Terse imperative',
    compression: '2.1× tighter',
    sampleIn: 'can you please look at `C:\\app\\worker.py` and tell me why it crashes on startup',
    sampleOut: 'Trace why `C:\\app\\worker.py` crashes on startup.',
  },
  {
    code: 'DGN',
    name: 'Diagnostic',
    tagline: 'Root-cause triage',
    tone: 'Investigative',
    compression: 'Structured',
    sampleIn: 'my react dashboard re renders like crazy when typing in `SearchBar.tsx`',
    sampleOut: 'Diagnose the re-render loop in `SearchBar.tsx` — isolate `useEffect` cleanup, stale closures, and state updates, then propose a minimal fix.',
  },
  {
    code: 'FRM',
    name: 'Formal',
    tagline: 'Client & exec comms',
    tone: 'Clear & non-accusatory',
    compression: 'Balanced',
    sampleIn: 'tell the client we have to push the launch back a week cuz of bugs',
    sampleOut: 'Communicate a one-week launch delay caused by identified bugs in a transparent tone, with timeline, mitigation, and next milestone.',
  },
  {
    code: 'SPC',
    name: 'Spec',
    tagline: 'Measurable acceptance',
    tone: 'Implementation brief',
    compression: 'Bounded',
    sampleIn: 'make a fish pond animation in html canvas that actually looks good',
    sampleOut: 'Build a 60fps HTML5 Canvas fish-pond animation with 4–6 fish sprites, wave ripples, bubbles, and responsive canvas resizing.',
  },
  {
    code: 'PLS',
    name: 'Light Polish',
    tagline: 'Fix typos, keep voice',
    tone: 'Minimal touch',
    compression: '1.0×',
    sampleIn: 'dolwoad the file from `C:\\Users\\dev\\report.csv` and bring me to the summary page',
    sampleOut: 'Download the file from `C:\\Users\\dev\\report.csv` and bring it to the summary page.',
  },
]

/** 05 — ONE MODEL. Every mode. (mirrors MatrixPay's "ONE PLATFORM. Every market.") */
export function Modes() {
  const [selected, setSelected] = useState(2) // Technical
  const m = MODES[selected]

  return (
    <section id="modes" className="relative bg-ink py-32">
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-[5.5%]">
        <Headline kicker="05 — Mode matrix" icon={<Orbit size={13} />} title={['One model.']} accent="Every mode." />

        <div className="mt-14 grid items-center gap-12 lg:grid-cols-[0.9fr_1.15fr_1fr]">
          {/* Left table */}
          <div>
            <div className="mono mb-3 flex items-center justify-between border-b border-white/10 pb-2 text-[9px] text-white/40">
              <span>Modes</span>
              <span>Compression · Select</span>
            </div>
            <div className="divide-y divide-white/[0.05]">
              {MODES.map((item, i) => {
                const on = i === selected
                return (
                  <button
                    key={item.code}
                    onClick={() => setSelected(i)}
                    className={`flex w-full items-center justify-between rounded-md px-3 py-3 text-left transition-colors ${
                      on ? 'bg-mint/15 text-white' : 'text-white/65 hover:bg-white/[0.03] hover:text-white'
                    }`}
                  >
                    <span className="flex items-baseline gap-4">
                      <span className={`mono w-9 text-[10px] font-semibold ${on ? 'text-mint' : 'text-white/80'}`}>{item.code}</span>
                      <span className="text-[13.5px]">{item.name}</span>
                    </span>
                    <span className="mono text-[9.5px] text-white/45">{item.compression}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Center coin ring */}
          <div className="relative mx-auto aspect-square w-full max-w-[400px]">
            {/* particle halo ring */}
            <div className="pointer-events-none absolute inset-4 rounded-full border-[18px] border-dashed border-mint/15 blur-[1px] [animation:spin_55s_linear_infinite]" />
            <div className="pointer-events-none absolute inset-8 rounded-full border border-white/10" />
            <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(94,242,176,0.12),transparent_62%)]" />

            {MODES.map((item, i) => {
              const a = (i / MODES.length) * Math.PI * 2 - Math.PI / 2
              const r = 36
              const x = 50 + Math.cos(a) * r
              const y = 50 + Math.sin(a) * r
              const on = i === selected
              return (
                <button
                  key={item.code}
                  onClick={() => setSelected(i)}
                  style={{ left: `${x}%`, top: `${y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-300 ${
                    on
                      ? 'z-10 h-20 w-20 scale-110 border-2 border-mint bg-[radial-gradient(circle_at_30%_30%,#27684e,#0a1913)] text-white shadow-[0_0_40px_rgba(94,242,176,0.55)]'
                      : 'h-16 w-16 border border-white/20 bg-[radial-gradient(circle_at_30%_30%,#1a2621,#070d0b)] text-white/75 hover:border-mint/60 hover:text-white'
                  }`}
                >
                  <span className="mono block text-[11px] font-semibold tracking-[0.08em]">{item.code}</span>
                  {on && <span className="mono mt-0.5 block text-[7.5px] text-mint">Active</span>}
                </button>
              )
            })}
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="text-center">
                <div className="mono text-[9px] text-mint">0 swaps</div>
                <div className="text-[12px] text-white/45">1 file</div>
              </div>
            </div>
          </div>

          {/* Right detail card */}
          <div className="glass rounded-2xl p-6">
            <div className="mono text-[9px] text-white/45">Selected mode</div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-[32px] font-bold tracking-tight text-white">{m.code}</span>
              <span className="text-[14px] text-white/50">{m.name}</span>
            </div>

            <dl className="mt-5 divide-y divide-white/[0.06] border-y border-white/[0.06] text-[13px]">
              {[
                ['Focus', m.tagline],
                ['Tone', m.tone],
                ['Compression', m.compression],
                ['Model swap', 'None (instant)'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between py-2.5">
                  <dt className="text-white/45">{k}</dt>
                  <dd className="font-medium text-white/90">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 space-y-2.5 text-[12.5px]">
              <div className="rounded-lg bg-black/40 p-3 text-white/50">
                <span className="mono mr-2 text-[8.5px] text-white/35">IN</span>
                {m.sampleIn}
              </div>
              <div className="rounded-lg border border-mint/25 bg-mint/[0.06] p-3 text-white/90">
                <span className="mono mr-2 text-[8.5px] text-mint">OUT</span>
                {m.sampleOut}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
