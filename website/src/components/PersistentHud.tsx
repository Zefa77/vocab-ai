import { STAGES } from '@/data/prompterData'
import type { StageIndex } from '@/data/prompterData'

interface PersistentHudProps {
  activeStage: StageIndex
  onSelectStage: (index: StageIndex) => void
}

export function PersistentHud({ activeStage, onSelectStage }: PersistentHudProps) {
  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none">
      {/* Top-Left: Sleek Modern Prompter v1 Wordmark */}
      <div
        className="absolute flex items-center pointer-events-auto"
        style={{ top: 'var(--hud-pad-y)', left: 'var(--hud-pad-x)' }}
        data-interactive-surface="true"
      >
        <button
          type="button"
          onClick={() => onSelectStage(0)}
          className="group inline-flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer"
          aria-label="Prompter v1 — Back to Overview"
        >
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded-full bg-gradient-to-br from-[#F5B041] to-[#8C4D06] shadow-[0_0_0_3px_rgba(229,154,43,0.24)] transition-transform duration-200 group-hover:scale-110"
          />
          <span className="font-display text-[21px] sm:text-[23px] font-bold tracking-[-0.03em] text-[#221D19] leading-none">
            Prompter
          </span>
          <span className="inline-flex items-center rounded-full bg-[#FFF3D6] border border-[#E59A2B]/55 px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.02em] text-[#8C4D06] leading-none shadow-[0_2px_8px_-3px_rgba(180,105,14,0.35)]">
            v1
          </span>
        </button>
      </div>

      {/* Top-Center: Single Sleek Floating Navigation Pill */}
      <nav
        aria-label="Primary section navigation"
        className="
          absolute left-1/2 -translate-x-1/2 pointer-events-auto
          top-[calc(var(--hud-pad-y)+44px)] md:top-[calc(var(--hud-pad-y)-4px)]
          flex items-center gap-0.5 sm:gap-1 p-1.5 rounded-full
          bg-[#FAF9F6]/94 border border-[#241B14]/14
          shadow-[0_12px_30px_-12px_rgba(36,27,20,0.2),inset_0_1px_0_rgba(255,255,255,0.9)]
        "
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
              className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 sm:px-4.5 py-1.5 text-[12.5px] sm:text-[13.5px] font-semibold tracking-[-0.01em] border-0 cursor-pointer transition-all duration-200 ${
                isActive
                  ? 'bg-[#241B14] text-[#FAF6F0] shadow-[0_6px_16px_-6px_rgba(36,27,20,0.55)]'
                  : 'bg-transparent text-[#534940] hover:text-[#221D19] hover:bg-[#241B14]/[0.06]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#E59A2B] shrink-0"
                />
              )}
              <span>{stage.navLabel}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
