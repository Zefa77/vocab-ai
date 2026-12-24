import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Wordmark } from './Logo'

const LINKS = [
  { label: 'Systems', href: '#systems' },
  { label: 'Playground', href: '#playground' },
  { label: 'Evals', href: '#evals' },
  { label: 'Privacy', href: '#vault' },
  { label: 'Modes', href: '#modes' },
  { label: 'Install', href: '#install' },
]

export function Nav({ ready }: { ready: boolean }) {
  const [compact, setCompact] = useState(false)
  const [open, setOpen] = useState(false)
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const y = window.scrollY
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (barRef.current) barRef.current.style.transform = `scaleX(${max > 0 ? Math.max(0.12, y / max) : 0})`
      setCompact(y > window.innerHeight * 0.6)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-40 transition-[opacity,transform] duration-1000"
        style={{ opacity: ready ? 1 : 0, transform: ready ? 'none' : 'translateY(-8px)', transitionTimingFunction: 'var(--ease-out)' }}
      >
        <div
          className="absolute inset-0 -z-10 bg-gradient-to-b from-ink/90 to-transparent transition-opacity duration-500"
          style={{ opacity: compact ? 1 : 0 }}
        />
        <div className="relative mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-6 sm:px-10 lg:px-[5.5%]">
          <Wordmark />
          <nav
            className="hidden items-center gap-8 transition-all duration-500 lg:flex"
            style={{ opacity: compact ? 0 : 1, pointerEvents: compact ? 'none' : 'auto', transform: `translateY(${compact ? -6 : 0}px)` }}
          >
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className="text-[13px] font-medium text-white/70 transition-colors hover:text-white">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <a href="#install" className="pill-dark">
              <span className="live-dot" /> Get Prompter
            </a>
            <button
              onClick={() => setOpen(true)}
              className="flex items-center gap-3 rounded-full px-3 py-2 text-[13px] font-medium text-white/80 transition-all duration-500 hover:text-white lg:data-[compact=false]:pointer-events-none lg:data-[compact=false]:w-0 lg:data-[compact=false]:opacity-0"
              data-compact={compact}
              aria-label="Open menu"
            >
              <span className="hidden sm:inline">Menu</span>
              <span className="grid h-7 w-7 place-items-center rounded-full bg-white/10">
                <span className="flex w-3 flex-col gap-[3px]">
                  <span className="h-px w-full bg-current" />
                  <span className="h-px w-full bg-current" />
                </span>
              </span>
            </button>
          </div>
        </div>
        {/* scroll progress line */}
        <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-[5.5%]">
          <div className="relative h-px w-full transition-opacity duration-500" style={{ opacity: compact ? 1 : 0.7 }}>
            <div className="absolute inset-0 bg-white/[0.06]" style={{ opacity: compact ? 1 : 0 }} />
            <div ref={barRef} className="absolute inset-0 origin-left bg-gradient-to-r from-mint/80 to-mint/40" style={{ transform: 'scaleX(0.12)' }} />
          </div>
        </div>
      </header>

      {/* Menu overlay */}
      <div
        className="fixed inset-0 z-50 bg-ink/95 backdrop-blur-xl transition-opacity duration-500"
        style={{ opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none' }}
        aria-hidden={!open}
      >
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-6 sm:px-10 lg:px-[5.5%]">
          <Wordmark />
          <button onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <nav className="mx-auto mt-[8vh] flex max-w-[1440px] flex-col gap-2 px-6 sm:px-10 lg:px-[5.5%]">
          {LINKS.map((l, i) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="group flex items-baseline gap-6 border-b border-white/[0.07] py-4 transition-all duration-700"
              style={{ transform: open ? 'none' : 'translateY(20px)', opacity: open ? 1 : 0, transitionDelay: `${open ? 80 + i * 50 : 0}ms`, transitionTimingFunction: 'var(--ease-out)' }}
            >
              <span className="mono text-[10px] text-mint">0{i + 1}</span>
              <span className="display text-[clamp(2rem,5vw,3.6rem)] text-white transition-colors group-hover:text-mint-soft">{l.label}</span>
            </a>
          ))}
        </nav>
      </div>
    </>
  )
}
