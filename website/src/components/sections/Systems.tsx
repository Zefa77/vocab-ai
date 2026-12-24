import { useRef } from 'react'
import { Cpu, GitCompareArrows, Lock, ScanSearch, ShieldCheck, Sparkles, Workflow, Eraser, FileText } from 'lucide-react'
import { Headline, SubHeadline } from '@/components/ui/Headline'
import { IsoScene } from '@/components/ui/IsoScene'
import { useInView, useScrollProgress } from '@/lib/hooks'

const SYSTEMS = [
  {
    n: '01',
    name: 'Token shield',
    live: '100% preserved',
    title: 'Code that',
    accent: 'never gets touched.',
    body: 'Before a single word is rewritten, backticks, fenced blocks, file paths, URLs and quoted errors are masked out — then restored byte-for-byte after inference.',
    rows: [
      ['Inline code', 'auth.ts'],
      ['File paths', 'C:\\app\\worker.py'],
      ['URLs & quotes', '"ECONNREFUSED"'],
    ],
    stats: [
      ['Kept', '100', '%'],
      ['Before tuning', '44.4', '%'],
      ['Lift', '+55.6', 'pt'],
    ],
    scene: { hub: { label: 'MASK', icon: Lock }, left: { label: 'RAW', icon: FileText }, right: { label: 'LOCKED', icon: ShieldCheck }, chips: ['auth.ts', 'https://', '"ERR"'] },
  },
  {
    n: '02',
    name: 'Rewrite core',
    live: '0.8B · Q4_K_M',
    title: 'Vague in,',
    accent: 'directional out.',
    body: 'A Qwen 3.5 0.8B specialist, LoRA-tuned on 2,250 curated prompt upgrades, swaps weak verbs and hand-wavy nouns for the vocabulary a model actually steers by.',
    rows: [
      ['Base', 'Qwen3.5-0.8B'],
      ['Training pairs', '2,250 + 250 val'],
      ['Decode', 'temp 0.2 · rp 1.15'],
    ],
    stats: [
      ['Perplexity', '9.99', ''],
      ['Was', '22.23', ''],
      ['Val loss', '2.30', ''],
    ],
    scene: { hub: { label: '0.8B', icon: Cpu }, left: { label: 'VAGUE', icon: FileText }, right: { label: 'SHARP', icon: Sparkles }, chips: ['thing', 'nicer', 'fast'] },
  },
  {
    n: '03',
    name: 'Diff engine',
    live: 'word-level spans',
    title: 'Every change,',
    accent: 'shown above the word.',
    body: 'The backend returns structured change spans, so the floating window can pin a tiny upgrade box directly above each word it touched — accept with Tab, bail with Esc.',
    rows: [
      ['Output', 'prompt + spans'],
      ['Accept', 'Tab / Ctrl+Enter'],
      ['Cancel', 'Esc'],
    ],
    stats: [
      ['Avg words', '27.8', 'w'],
      ['Was', '49.9', 'w'],
      ['Shorter', '44', '%'],
    ],
    scene: { hub: { label: 'DIFF', icon: GitCompareArrows }, left: { label: 'BEFORE', icon: FileText }, right: { label: 'SPANS', icon: Workflow }, chips: ['- thing', '+ flow', '- plz'] },
  },
  {
    n: '04',
    name: 'Filler sentinel',
    live: '0 filler leaks',
    title: 'Noise,',
    accent: 'caught in motion.',
    body: 'A guard pass strips “Sure! Here’s your prompt:”, hedging and slang, and rejects bloated thesaurus swaps that would blur technical intent.',
    rows: [
      ['Filler-free', '100%'],
      ['Weak-word-free', '100%'],
      ['Chatty preambles', 'blocked'],
    ],
    stats: [
      ['Filler-free', '100', '%'],
      ['Weak words', '0', ''],
      ['Modes', '8', ''],
    ],
    scene: { hub: { label: 'GUARD', icon: ScanSearch }, left: { label: 'FILLER', icon: FileText }, right: { label: 'CLEAN', icon: Eraser }, chips: ['plz', 'kinda', 'Sure!'] },
  },
]

function SystemRow({ s, i }: { s: (typeof SYSTEMS)[number]; i: number }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.2)
  const flip = i % 2 === 1
  return (
    <div ref={ref} className={`${inView ? 'is-in' : ''} relative grid items-center gap-10 py-16 lg:grid-cols-[1.25fr_1fr] lg:gap-20 lg:py-24`}>
      <div className={`fade-up ${flip ? 'lg:order-2' : ''}`}>
        <div className="mono mb-4 flex items-center gap-2 text-[9.5px] text-white/45">
          {s.n} — {s.name}
          <span className="live-dot ml-1" /> <span className="text-white/60">Live · {s.live}</span>
        </div>
        <div className="frame-corners glass rounded-sm p-3 sm:p-6">
          <IsoScene id={`sys-${s.n}`} hub={s.scene.hub} left={s.scene.left} right={s.scene.right} chips={s.scene.chips} />
        </div>
      </div>
      <div className={flip ? 'lg:order-1' : ''}>
        <SubHeadline title={s.title} accent={s.accent} />
        <p className="fade-up mt-5 max-w-md text-[14.5px] leading-relaxed text-white/60" style={{ ['--d' as string]: '120ms' }}>
          {s.body}
        </p>
        <div className="fade-up mt-7 grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-white/[0.07] bg-white/[0.07]" style={{ ['--d' as string]: '200ms' }}>
          {s.stats.map(([k, v, u]) => (
            <div key={k} className="bg-ink px-4 py-3.5">
              <div className="mono text-[8.5px] text-white/40">{k}</div>
              <div className="mt-1.5 text-[22px] font-medium tabular-nums text-white">
                {v}
                <span className="ml-0.5 text-[12px] text-white/50">{u}</span>
              </div>
            </div>
          ))}
        </div>
        <ul className="fade-up mt-6 border-t border-white/[0.07]" style={{ ['--d' as string]: '260ms' }}>
          {s.rows.map(([k, v], j) => (
            <li key={k} className="flex items-center justify-between border-b border-white/[0.07] py-3 text-[13px]">
              <span className="flex items-center gap-3 text-white/75">
                <span className={`h-1.5 w-1.5 rounded-full ${j === 0 ? 'bg-mint shadow-[0_0_8px_#5ef2b0]' : 'bg-white/20'}`} />
                <span className="mono text-[9px] text-white/35">0{j + 1}</span>
                {k}
              </span>
              <span className="mono text-[9.5px] normal-case tracking-[0.04em] text-white/45">{v}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** 01 — FOUR SYSTEMS. One motion. A signal line threads every system. */
export function Systems() {
  const wrap = useRef<HTMLElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)
  useScrollProgress(wrap, (p) => {
    if (line.current) line.current.style.transform = `scaleY(${p})`
    if (dot.current) dot.current.style.top = `${p * 100}%`
  })
  return (
    <section id="systems" ref={wrap} className="grid-bg relative bg-ink pb-20 pt-32">
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-[5.5%]">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <Headline kicker="01 — Operating layer" icon={<Sparkles size={13} />} title={['Four systems.']} accent="One motion." />
          <p className="max-w-sm pb-3 text-[14.5px] leading-relaxed text-white/55">
            Behind every rewrite, four local systems hand a single signal down the line — masking code, sharpening words, diffing spans and guarding against noise — with no cloud hop in between.
          </p>
        </div>

        <div className="relative mt-10">
          {/* signal line */}
          <div className="pointer-events-none absolute bottom-0 left-[calc(55.56%-0.28rem)] top-0 hidden w-px bg-white/[0.06] lg:block">
            <div ref={line} className="absolute inset-0 origin-top bg-gradient-to-b from-mint via-mint/70 to-mint/20" style={{ transform: 'scaleY(0)' }} />
            <div ref={dot} className="absolute left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint shadow-[0_0_14px_4px_rgba(94,242,176,0.6)]" />
            <div className="mono absolute -top-8 left-3 whitespace-nowrap text-[9px] text-white/40">Signal in</div>
          </div>
          {SYSTEMS.map((s, i) => (
            <SystemRow key={s.n} s={s} i={i} />
          ))}
        </div>
      </div>
    </section>
  )
}
