import { STAGES } from '@/data/prompterData'
import type { StageIndex } from '@/data/prompterData'

interface PersistentHudProps {
  activeStage: StageIndex
  discoveredCount: number
  totalNodes: number
  onSelectStage: (index: StageIndex) => void
}

export function PersistentHud({
  activeStage,
  discoveredCount,
  totalNodes,
  onSelectStage,
}: PersistentHudProps) {
  const current = STAGES[activeStage]

  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none">
      {/* Top-Left: Brand + Version Tag */}
      <div
        className="absolute flex flex-col gap-1.5 pointer-events-auto"
        style={{ top: 'var(--hud-pad-y)', left: 'var(--hud-pad-x)' }}
        data-interactive-surface="true"
      >
        <button
          type="button"
          onClick={() => onSelectStage(0)}
          className="font-mono-hud text-left text-[13px] sm:text-sm font-medium tracking-[0.08em] text-[#1A1B1C] hover:opacity-70 transition-opacity cursor-pointer bg-transparent border-0 p-0"
        >
          (PROMPTER_V1)
        </button>
        <span className="font-mono-hud text-[11px] tracking-[0.12em] text-[#4A4C4E]">
          [ v01 // LOCAL ]
        </span>
      </div>

      {/* Top-Right: Vertical Stacked Nav with ↗ Arrows */}
      <nav
        aria-label="Section navigation"
        className="absolute flex flex-col items-end gap-1 pointer-events-auto"
        style={{ top: 'var(--hud-pad-y)', right: 'var(--hud-pad-x)' }}
        data-interactive-surface="true"
      >
        {STAGES.map((stage) => {
          const isActive = stage.index === activeStage
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onSelectStage(stage.index)}
              aria-current={isActive ? 'step' : undefined}
              className={`group flex items-center gap-1.5 text-[12px] sm:text-[13px] tracking-[0.01em] bg-transparent border-0 p-0 py-0.5 cursor-pointer transition-colors ${
                isActive
                  ? 'text-[#1A1B1C] font-semibold'
                  : 'text-[#4A4C4E] font-normal hover:text-[#1A1B1C]'
              }`}
            >
              <span
                className={`inline-block h-[4px] w-[4px] rounded-full transition-opacity ${
                  isActive ? 'bg-[#7D4D0B] opacity-100' : 'opacity-0'
                }`}
              />
              <span>{stage.navLabel}</span>
              <span className="text-[11px] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                ↗
              </span>
            </button>
          )
        })}
      </nav>

      {/* Middle-Right: Dynamic Index Counter [ 001.004 ] + Clickable Vertical Ticks */}
      <div
        className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 flex-col items-end gap-3 pointer-events-auto"
        style={{ right: 'var(--hud-pad-x)' }}
        data-interactive-surface="true"
      >
        <span className="font-mono-hud text-[11px] tracking-[0.12em] text-[#1A1B1C]">
          {current.counter}
        </span>
        <div className="flex flex-col items-end gap-2">
          {STAGES.map((stage) => {
            const isActive = stage.index === activeStage
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => onSelectStage(stage.index)}
                aria-label={`Jump to ${stage.navLabel}`}
                className="p-1 -mr-1 bg-transparent border-0 cursor-pointer flex items-center"
              >
                <span
                  className={`block h-[1.5px] transition-all duration-300 ${
                    isActive ? 'w-5 bg-[#1A1B1C]' : 'w-2.5 bg-[#4A4C4E]/55 hover:bg-[#1A1B1C]'
                  }`}
                />
              </button>
            )
          })}
        </div>
      </div>

      {/* Bottom-Left: Minimal 3-Node Local Network Icon + Inspection Telemetry Count */}
      <div
        className="absolute flex items-center gap-3 pointer-events-auto"
        style={{ bottom: 'var(--hud-pad-y)', left: 'var(--hud-pad-x)' }}
        data-interactive-surface="true"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-[#1A1B1C]"
        >
          <circle cx="18" cy="5" r="2.2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="6" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="18" cy="19" r="2.2" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M8 10.9L16 6.1M8 13.1L16 17.9"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
        <span className="hidden sm:inline font-mono-hud text-[11px] tracking-[0.1em] text-[#4A4C4E]">
          AI NODES [ {String(discoveredCount).padStart(2, '0')} / {String(totalNodes).padStart(2, '0')} ]
        </span>
      </div>

      {/* Bottom-Right (mobile compact index) */}
      <div
        className="sm:hidden absolute font-mono-hud text-[11px] tracking-[0.1em] text-[#1A1B1C]"
        style={{ bottom: 'var(--hud-pad-y)', right: 'var(--hud-pad-x)' }}
      >
        {current.letter} {current.counter}
      </div>
    </div>
  )
}
