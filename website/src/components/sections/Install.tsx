import { useState } from 'react'
import { ArrowRight, Check, Copy, Terminal } from 'lucide-react'
import { Wordmark } from '@/components/Logo'
import { OLLAMA_SETUP_COMMANDS } from '@/data/prompterData'
import { useInView } from '@/lib/hooks'

/** Closing — "THE FUTURE IS ALREADY LOCAL." + real Ollama setup + footer. */
export function Install() {
  const [ref, inView] = useInView<HTMLElement>(0.2)
  const [copied, setCopied] = useState(false)

  const copyAll = async () => {
    await navigator.clipboard?.writeText(OLLAMA_SETUP_COMMANDS.join('\n'))
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <section id="install" ref={ref} className="relative overflow-hidden bg-ink pt-32">
      <div className="pointer-events-none absolute inset-x-0 top-10 mx-auto h-[420px] max-w-[780px] rounded-full bg-[radial-gradient(circle,rgba(94,242,176,0.16),transparent_68%)] blur-3xl" />

      <div className={`${inView ? 'is-in' : ''} relative mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-[5.5%]`}>
        <div className="text-center">
          <div className="mono fade-up text-[10px] text-mint">06 — Run it locally</div>
          <h2 className="display mx-auto mt-6 max-w-[14ch] text-[clamp(2.8rem,7vw,6.8rem)]">
            <span className="reveal-line">
              <span className="chrome-text">The sharpener</span>
            </span>
            <span className="reveal-line">
              <span className="chrome-text" style={{ ['--d' as string]: '100ms' }}>
                is already
              </span>
            </span>
            <span className="reveal-line">
              <span className="accent" style={{ ['--d' as string]: '200ms' }}>
                local.
              </span>
            </span>
          </h2>
          <p className="fade-up mx-auto mt-6 max-w-md text-[15px] leading-relaxed text-white/60" style={{ ['--d' as string]: '260ms' }}>
            Four commands. One 509.9 MB GGUF file. Works offline via Ollama on an 8 GB CPU-only laptop.
          </p>
        </div>

        {/* Terminal card */}
        <div className="fade-up glass frame-corners mx-auto mt-12 max-w-[680px] rounded-2xl p-6 sm:p-8" style={{ ['--d' as string]: '320ms' }}>
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="mono flex items-center gap-2 text-[10px] text-white/60">
              <Terminal size={13} className="text-mint" /> Ollama · prompter-v1
            </div>
            <button
              onClick={copyAll}
              className="mono inline-flex items-center gap-2 rounded-full border border-mint/40 bg-mint/10 px-3 py-1 text-[9.5px] text-mint transition-colors hover:bg-mint hover:text-ink"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? 'Copied' : 'Copy commands'}
            </button>
          </div>
          <pre className="mt-5 overflow-x-auto font-mono text-[13px] leading-[1.9] text-white/85">
            {OLLAMA_SETUP_COMMANDS.map((cmd, i) => (
              <div key={cmd} className="flex gap-4">
                <span className="select-none text-mint/55">$</span>
                <span>{cmd}</span>
                {i === 2 && <span className="ml-auto hidden text-white/30 sm:inline"># 509.9 MB Q4_K_M</span>}
              </div>
            ))}
          </pre>
          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
            <a
              href="https://github.com/Zefa77/vocab-ai"
              target="_blank"
              rel="noreferrer"
              className="btn-mint"
            >
              View repo &amp; Colab LoRA
              <span className="btn-orb">
                <ArrowRight size={16} />
              </span>
            </a>
            <span className="mono text-[9.5px] text-white/45">Qwen3.5-0.8B · MIT · CPU-ready</span>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-28 flex flex-col items-start justify-between gap-6 border-t border-white/[0.08] py-10 sm:flex-row sm:items-center">
          <Wordmark />
          <div className="mono flex flex-wrap gap-x-8 gap-y-2 text-[9.5px] text-white/45">
            <a href="#systems" className="hover:text-white">Systems</a>
            <a href="#playground" className="hover:text-white">Playground</a>
            <a href="#evals" className="hover:text-white">Evals</a>
            <a href="#vault" className="hover:text-white">Privacy</a>
            <a href="#modes" className="hover:text-white">Modes</a>
            <a href="https://github.com/Zefa77/vocab-ai" target="_blank" rel="noreferrer" className="hover:text-white">GitHub</a>
          </div>
          <div className="mono text-[9.5px] text-white/35">Vocab AI · 100% local</div>
        </footer>
      </div>
    </section>
  )
}
