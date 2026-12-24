import { useEffect, useRef } from 'react'
import { Lock } from 'lucide-react'
import { Headline } from '@/components/ui/Headline'
import { useVisible } from '@/lib/hooks'

const SPECS = [
  ['RUNTIME', '100% local Ollama', 'Runs on an 8 GB CPU laptop — zero GPU required'],
  ['NETWORK', '0 bytes sent', 'No API key, no telemetry, no cloud fallback'],
  ['WEIGHTS', '509.9 MB GGUF (Q4_K_M)', 'Single quantized file — inspectable Modelfile'],
  ['MASKING', '100% token lock', 'Code, paths, URLs & quotes never leave your box'],
]

/** 04 — LOCAL VAULT (gyroscopic aperture rings that respond to pointer). */
export function Vault() {
  const wrap = useRef<HTMLElement>(null)
  const rig = useRef<HTMLDivElement>(null)
  const visible = useVisible(wrap)

  useEffect(() => {
    if (!visible) return
    let raf = 0
    let t = 0
    let tx = 0
    let ty = 0
    let rx = 0
    let ry = 0
    const move = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 24
      ty = (e.clientY / window.innerHeight - 0.5) * -18
    }
    window.addEventListener('pointermove', move, { passive: true })
    const tick = () => {
      t += 0.008
      rx += (ty - rx) * 0.06
      ry += (tx - ry) * 0.06
      if (rig.current) {
        const rings = rig.current.querySelectorAll<HTMLElement>('[data-ring]')
        rings[0] && (rings[0].style.transform = `rotateX(${52 + rx}deg) rotateY(${ry}deg) rotateZ(${t * 16}deg)`)
        rings[1] && (rings[1].style.transform = `rotateX(${-38 + rx * 0.7}deg) rotateY(${25 + ry}deg) rotateZ(${-t * 24}deg)`)
        rings[2] && (rings[2].style.transform = `rotateX(${18 + rx * 0.4}deg) rotateY(${-40 + ry}deg) rotateZ(${t * 32}deg)`)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
    }
  }, [visible])

  return (
    <section id="vault" ref={wrap} className="relative overflow-hidden bg-ink py-32">
      <div className="mx-auto grid max-w-[1440px] items-center gap-16 px-6 sm:px-10 lg:grid-cols-[1fr_1.05fr] lg:px-[5.5%]">
        <div>
          <Headline kicker="04 — Local vault" icon={<Lock size={13} />} title={['Privacy']} accent="without compromise." />

          <dl className="mt-14 divide-y divide-white/[0.07] border-y border-white/[0.07]">
            {SPECS.map(([tag, title, sub]) => (
              <div key={tag} className="grid grid-cols-[90px_1fr] items-baseline gap-4 py-5">
                <dt className="mono text-[9.5px] text-mint/85">{tag}</dt>
                <dd>
                  <div className="text-[15px] font-medium text-white">{title}</div>
                  <div className="mt-0.5 text-[13px] text-white/45">{sub}</div>
                </dd>
              </div>
            ))}
          </dl>

          <div className="mono mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[9px] text-white/40">
            <span>· Offline-first</span>
            <span>· Open Modelfile</span>
            <span>· Colab LoRA pipeline</span>
          </div>
        </div>

        {/* Gyroscopic rings */}
        <div className="relative flex aspect-square max-h-[520px] w-full items-center justify-center" style={{ perspective: '1000px' }}>
          <div className="pointer-events-none absolute h-[70%] w-[70%] rounded-full bg-[radial-gradient(circle,rgba(94,242,176,0.22),transparent_65%)] blur-2xl" />
          <div ref={rig} className="relative h-[88%] w-[88%]" style={{ transformStyle: 'preserve-3d' }}>
            {/* Outer ring */}
            <div
              data-ring
              className="absolute inset-0 rounded-full border-[14px] border-[#111c17] shadow-[0_0_0_1px_rgba(168,245,210,0.35),inset_0_0_0_1px_rgba(168,245,210,0.2),0_0_50px_-10px_rgba(94,242,176,0.35)]"
            />
            {/* Mid ring with aperture blades */}
            <div
              data-ring
              className="absolute inset-[15%] rounded-full border-[10px] border-[#182821] shadow-[0_0_0_1px_rgba(168,245,210,0.5),0_0_40px_-8px_rgba(94,242,176,0.45)]"
            >
              {[0, 120, 240].map((deg) => (
                <div
                  key={deg}
                  className="absolute left-1/2 top-0 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-mint/60 bg-[#0d1f18]"
                  style={{ transformOrigin: '50% 180px', transform: `rotate(${deg}deg)` }}
                />
              ))}
            </div>
            {/* Inner ring */}
            <div
              data-ring
              className="absolute inset-[30%] rounded-full border-[6px] border-mint/45 shadow-[0_0_30px_rgba(94,242,176,0.45)]"
            />
            {/* Core sphere */}
            <div className="absolute inset-[39%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#8dffd0_24%,#144532_58%,#040907_100%)] shadow-[0_0_60px_rgba(94,242,176,0.55)]" />
          </div>

          <div className="mono absolute bottom-4 right-4 flex items-center gap-2 rounded-full border border-white/10 bg-ink/80 px-3.5 py-1.5 text-[9px] text-white/65 backdrop-blur">
            <span className="live-dot" /> Vault sealed · Local core online
          </div>
        </div>
      </div>
    </section>
  )
}
