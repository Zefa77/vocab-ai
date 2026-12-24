import { useRef } from 'react'
import atrium from '@/assets/atrium-hero.jpg'
import { LogoMark } from '@/components/Logo'
import { easeInOut, easeOut, range, useScrollProgress } from '@/lib/hooks'

const TOKENS: { raw: string; up?: string; code?: boolean }[] = [
  { raw: 'can u plz', up: '' },
  { raw: 'fix', up: 'Fix' },
  { raw: 'the' },
  { raw: 'login thing', up: 'login flow' },
  { raw: 'in' },
  { raw: '`auth.ts`', code: true },
  { raw: 'its kinda weird', up: 'by correcting validation, password checks & redirects.' },
]

/**
 * PHASE I — the floating mini-window tilts into view, sharpens its own prompt,
 * then the camera dives into the blinking caret (MatrixPay's card → chip zoom).
 */
export function FloatingWindow() {
  const wrap = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const bg = useRef<HTMLDivElement>(null)
  const flash = useRef<HTMLDivElement>(null)
  const caption = useRef<HTMLDivElement>(null)
  const tokenRefs = useRef<(HTMLSpanElement | null)[]>([])
  const caretRef = useRef<HTMLSpanElement>(null)

  useScrollProgress(wrap, (p) => {
    const enter = easeOut(range(p, 0, 0.32))
    const zoom = easeInOut(range(p, 0.6, 0.95))
    const rx = (1 - enter) * 28
    const ry = (1 - enter) * -34
    const rz = (1 - enter) * 9
    const s = 0.78 + enter * 0.22 + Math.pow(zoom, 2.2) * 26
    if (card.current && caretRef.current) {
      // dive straight into the blinking caret
      const c = caretRef.current
      card.current.style.transformOrigin = `${c.offsetLeft + c.offsetWidth / 2 + 1}px ${c.offsetTop + c.offsetHeight / 2 + 1}px`
    }
    if (card.current) {
      card.current.style.transform = `translate3d(0, ${(1 - enter) * 60}px, 0) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${s})`
      card.current.style.opacity = String(Math.min(1, range(p, 0, 0.12) * 1.2))
    }
    if (bg.current) bg.current.style.opacity = String(0.55 * (1 - range(p, 0.55, 0.8)))
    if (flash.current) flash.current.style.opacity = String(range(p, 0.86, 0.96) * (1 - range(p, 0.97, 1)))
    if (caption.current) {
      const c = range(p, 0.3, 0.42) * (1 - range(p, 0.58, 0.66))
      caption.current.style.opacity = String(c)
      caption.current.style.transform = `translateY(${(1 - c) * 12}px)`
    }
    // word-by-word sharpening while the card settles
    const swapAt = (i: number) => 0.24 + i * 0.035
    tokenRefs.current.forEach((el, i) => {
      if (!el) return
      el.dataset.on = p > swapAt(i) ? '1' : '0'
    })
  })

  return (
    <section ref={wrap} className="relative h-[320vh]" aria-label="The floating window">
      <div className="sticky top-0 flex h-[100svh] items-center justify-center overflow-hidden" style={{ perspective: '1400px' }}>
        <div ref={bg} className="absolute inset-0" style={{ opacity: 0.55 }}>
          <img src={atrium} alt="" aria-hidden="true" className="h-full w-full scale-110 object-cover blur-[6px] brightness-[0.45]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,#040706_85%)]" />
        </div>

        <div
          ref={card}
          className="relative w-[min(92vw,620px)] rounded-[22px] p-[1px] will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* rim light */}
          <div className="absolute inset-0 rounded-[22px] bg-gradient-to-br from-white/50 via-mint/20 to-white/10" />
          <div className="relative overflow-hidden rounded-[21px] bg-[linear-gradient(160deg,#121d19_0%,#070d0b_60%,#0a1612_100%)] px-7 pb-7 pt-6 shadow-[0_40px_120px_-30px_rgba(94,242,176,0.35)] sm:px-9">
            <div className="pointer-events-none absolute -right-24 top-6 h-56 w-[26rem] rotate-[-14deg] rounded-[50%] border-[3px] border-mint/70 shadow-[0_0_40px_rgba(94,242,176,0.7),inset_0_0_30px_rgba(94,242,176,0.4)]" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <LogoMark size={20} />
                <span className="text-[19px] font-bold tracking-[0.04em] text-white/90">PROMPTER</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="mono rounded-full border border-mint/30 px-2.5 py-1 text-[9px] text-mint">Technical</span>
                <span className="live-dot" />
              </div>
            </div>

            <div className="mono mt-7 text-[9px] text-white/40">Live rewrite · 412 ms</div>
            <p className="mt-7 min-h-[5.5em] text-[clamp(1.1rem,2.6vw,1.55rem)] font-medium leading-[1.6] text-white/90">
              {TOKENS.map((t, i) => (
                <span
                  key={i}
                  ref={(el) => {
                    tokenRefs.current[i] = el
                  }}
                  data-on="0"
                  className="group/tok relative mr-[0.3em] inline"
                >
                  {t.code ? (
                    <code className="mono rounded-md border border-mint/30 bg-mint/10 px-1.5 py-0.5 text-[0.72em] normal-case tracking-normal text-mint">
                      {t.raw}
                    </code>
                  ) : t.up === undefined ? (
                    <span>{t.raw}</span>
                  ) : (
                    <>
                      <span className="text-white/45 line-through decoration-white/30 transition-opacity duration-300 group-data-[on=1]/tok:hidden">
                        {t.raw}
                      </span>
                      <span className="hidden border-b border-mint/70 text-white group-data-[on=1]/tok:inline">{t.up}</span>
                      {t.up && (
                        <span className="mono pointer-events-none absolute -top-6 left-0 whitespace-nowrap rounded-md border border-mint/30 bg-[#0b1a14] px-1.5 py-0.5 text-[8px] text-mint opacity-0 transition-all duration-500 group-data-[on=1]/tok:-translate-y-0.5 group-data-[on=1]/tok:opacity-100">
                          ↑ {t.raw}
                        </span>
                      )}
                    </>
                  )}
                </span>
              ))}
              <span ref={caretRef} className="caret ml-0.5 inline-block h-[1.05em] w-[0.5em] translate-y-[0.18em] bg-mint" />
            </p>

            <div className="mt-8 flex items-end justify-between">
              <div>
                <div className="mono text-[8.5px] text-white/40">Tokens locked</div>
                <div className="mt-1 text-[15px] font-semibold tracking-wide text-white/85">`auth.ts` · verbatim</div>
              </div>
              <div className="text-right">
                <div className="mono text-[8.5px] text-white/40">Accept</div>
                <div className="mt-1 text-[15px] font-semibold text-white/85">
                  <kbd className="mono rounded border border-white/20 px-1.5 py-0.5 text-[10px]">Tab</kbd>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div ref={caption} className="absolute bottom-[8vh] left-0 right-0 text-center opacity-0">
          <div className="mono text-[10px] text-mint/80">Phase I — The window</div>
          <div className="mt-2 text-[15px] text-white/70">Floats over every app. Sharpens as you type. Never phones home.</div>
        </div>

        <div ref={flash} className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#5ef2b0_0%,#0a3a26_45%,#040706_80%)] opacity-0" />
      </div>
    </section>
  )
}
