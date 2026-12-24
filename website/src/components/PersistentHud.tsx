import { STAGES } from '@/data/prompterData'
import type { StageIndex } from '@/data/prompterData'

interface PersistentHudProps {
  activeStage: StageIndex
  onSelectStage: (index: StageIndex) => void
}

export function PersistentHud({ activeStage, onSelectStage }: PersistentHudProps) {
  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none">
      {/* Top-Left: Faceted Crystal Emblem + Minimal Prompter v1 Wordmark */}
      <div
        className="absolute flex items-center pointer-events-auto"
        style={{ top: 'var(--hud-pad-y)', left: 'var(--hud-pad-x)' }}
        data-interactive-surface="true"
      >
        <button
          type="button"
          onClick={() => onSelectStage(0)}
          className="pressable group inline-flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer"
          aria-label="Prompter v1 — Back to Overview"
        >
          {/* Minimal geometric Faceted Prism Crystal mark */}
          <svg
            width="20"
            height="22"
            viewBox="0 0 20 22"
            fill="none"
            aria-hidden="true"
            className="text-[#22D3EE] transition-transform duration-200 group-hover:scale-105"
          >
            <path
              d="M10 1.2L18 11L10 20.8L2 11L10 1.2Z"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M10 1.2V20.8M2 11H18"
              stroke="#A5F3FC"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
          </svg>
          <span className="inline-flex items-baseline gap-1.5">
            <span className="font-display text-[20px] sm:text-[22px] font-bold tracking-[-0.035em] text-[#ECFEFF] group-hover:text-[#67E8F9] transition-colors leading-none">
              Prompter
            </span>
            <span className="font-mono-hud text-[11px] font-semibold tracking-[0.04em] text-[#22D3EE] leading-none">
              v1
            </span>
          </span>
        </button>
      </div>

      {/* Top-Center: Single Sleek Dark-Cyan Floating Navigation Pill */}
      <nav
        aria-label="Primary section navigation"
        className="
          absolute left-1/2 -translate-x-1/2 pointer-events-auto
          top-[calc(var(--hud-pad-y)+42px)] md:top-[calc(var(--hud-pad-y)-6px)]
          flex items-center gap-0.5 sm:gap-1 p-1.5 rounded-full
          bg-[#061820]/90 border border-[#22D3EE]/24
          shadow-[0_14px_34px_-12px_rgba(0,8,12,0.72),inset_0_1px_0_rgba(165,243,252,0.14)]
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
              className={`pressable relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 sm:px-4.5 py-1.5 text-[12.5px] sm:text-[13.5px] font-semibold tracking-[-0.01em] border-0 cursor-pointer ${
                isActive
                  ? 'bg-[#22D3EE] text-[#04131A] shadow-[0_6px_18px_-4px_rgba(34,211,238,0.55)]'
                  : 'bg-transparent text-[#9AC8D6] hover:text-[#ECFEFF] hover:bg-[#22D3EE]/12'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#04131A] shrink-0"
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
