import { useEffect, useState } from 'react'

interface TickerPair {
  mode: string
  raw: string
  sharp: string
  token: string
  ms: number
}

const TICKER_PAIRS: readonly TickerPair[] = [
  {
    mode: 'Normal',
    raw: 'can u plz fix the login thing in `auth.ts` its kinda weird',
    sharp: 'Fix the login flow in `auth.ts` by correcting form validation and redirect logic.',
    token: '`auth.ts`',
    ms: 38,
  },
  {
    mode: 'Concise',
    raw: 'can you please look at `C:\\app\\worker.py` and tell me why it crashes',
    sharp: 'Trace why `C:\\app\\worker.py` crashes on startup.',
    token: '`C:\\app\\worker.py`',
    ms: 29,
  },
  {
    mode: 'Diagnostic',
    raw: 'my react dashboard re renders like crazy when typing in `SearchBar.tsx`',
    sharp: 'Diagnose the uncontrolled re-render loop in `SearchBar.tsx` and isolate hook cleanup.',
    token: '`SearchBar.tsx`',
    ms: 44,
  },
] as const

function highlightToken(text: string, token: string, dark: boolean) {
  const parts = text.split(token)
  if (parts.length === 1) return text
  return (
    <>
      {parts[0]}
      <span
        className={
          dark
            ? 'font-mono-hud text-[0.9em] font-semibold px-1.5 py-0.5 rounded bg-[#E59A2B]/25 text-[#FFE6A3] border border-[#E59A2B]/60'
            : 'font-mono-hud text-[0.9em] font-semibold px-1.5 py-0.5 rounded bg-[#FFF3D6] text-[#8C4D06] border border-[#E59A2B]/60'
        }
      >
        {token}
      </span>
      {parts.slice(1).join(token)}
    </>
  )
}

interface HeroLiveTickerProps {
  onTryLive: () => void
}

export function HeroLiveTicker({ onTryLive }: HeroLiveTickerProps) {
  const [reducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [pairIdx, setPairIdx] = useState(0)
  const [phase, setPhase] = useState<'typing' | 'sharpened'>(() =>
    reducedMotion ? 'sharpened' : 'typing',
  )
  const [charCount, setCharCount] = useState(() =>
    reducedMotion ? TICKER_PAIRS[0].raw.length : 0,
  )

  const current = TICKER_PAIRS[pairIdx]

  useEffect(() => {
    if (reducedMotion) return

    let timer = 0
    if (phase === 'typing') {
      if (charCount < current.raw.length) {
        timer = window.setTimeout(() => setCharCount((c) => c + 2), 26)
      } else {
        timer = window.setTimeout(() => setPhase('sharpened'), 360)
      }
    } else {
      timer = window.setTimeout(() => {
        setPairIdx((idx) => (idx + 1) % TICKER_PAIRS.length)
        setCharCount(0)
        setPhase('typing')
      }, 3400)
    }

    return () => window.clearTimeout(timer)
  }, [reducedMotion, phase, charCount, current.raw.length])

  const typedSlice = current.raw.slice(0, charCount)

  return (
    <div
      className="mt-5 rounded-xl bg-[#F3F0EA]/95 border border-[#241B14]/12 p-3.5 text-left"
      data-interactive-surface="true"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <span
            className={`h-2 w-2 rounded-full transition-colors duration-200 ${
              phase === 'sharpened' ? 'bg-[#E59A2B]' : 'bg-[#8C4D06]/45'
            }`}
          />
          <span className="font-mono-hud text-[10px] font-semibold tracking-[0.1em] uppercase text-[#8C4D06]">
            {phase === 'sharpened' ? `Sharpened · ${current.mode}` : 'Live Local Draft'}
          </span>
        </div>
        <button
          type="button"
          onClick={onTryLive}
          className="pressable font-mono-hud text-[10px] font-semibold text-[#534940] hover:text-[#8C4D06] bg-transparent border-0 p-0 cursor-pointer"
        >
          {phase === 'sharpened' ? `${current.ms}ms · Try live →` : 'Try live →'}
        </button>
      </div>

      {/* Raw typing line */}
      <div className="text-[12.5px] leading-[1.45] text-[#534940] min-h-[36px] mb-2">
        <span>{typedSlice}</span>
        {phase === 'typing' && (
          <span className="inline-block w-[2px] h-[13px] align-middle ml-0.5 bg-[#8C4D06] live-caret" />
        )}
      </div>

      {/* Sharpened Prompter v1 output bar */}
      <div
        className={`rounded-lg px-3 py-2.5 text-[12.5px] leading-[1.45] transition-opacity duration-200 ${
          phase === 'sharpened'
            ? 'iris-espresso text-[#FAF6F0] opacity-100'
            : 'bg-[#241B14]/8 text-[#7A6F65] opacity-75'
        }`}
      >
        {phase === 'sharpened' ? (
          highlightToken(current.sharp, current.token, true)
        ) : (
          <span className="font-mono-hud text-[11px]">Locking protected tokens…</span>
        )}
      </div>
    </div>
  )
}
