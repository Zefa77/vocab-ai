import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { AI_INSPECTION_NODES } from '@/data/prompterData'
import type { InspectionNode, StageIndex } from '@/data/prompterData'

interface AITelemetryOverlayProps {
  activeStage: StageIndex
}

export function AITelemetryOverlay({ activeStage }: AITelemetryOverlayProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [pinned, setPinned] = useState<{ id: string; stage: StageIndex } | null>(null)
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }))
  const [isTouchDevice] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: none), (pointer: coarse)').matches,
  )

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight })
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(null)
        setHoveredId(null)
      }
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  // Hide hotspots cleanly in Stage C (Examples) and Stage D (Benchmarks & Local Setup)
  if (activeStage >= 2) {
    return null
  }

  // Filter nodes that have an exact strand anchor in the current stage
  const stageNodes = AI_INSPECTION_NODES.filter((n) => n.anchors[activeStage] !== undefined)

  // Only keep active id if it belongs to the current stage
  const stageIds = new Set(stageNodes.map((n) => n.id))
  const effectivePinnedId =
    pinned && pinned.stage === activeStage && stageIds.has(pinned.id) ? pinned.id : null
  const effectiveHoveredId = hoveredId && stageIds.has(hoveredId) ? hoveredId : null
  const activeId = effectivePinnedId ?? effectiveHoveredId
  const activeNode: InspectionNode | null = activeId
    ? stageNodes.find((n) => n.id === activeId) ?? null
    : null

  // Exact canvas S-unit projection so every dot sits directly ON the yellow 3D optical strands
  const S = Math.min(viewport.w, viewport.h) * (viewport.w < 768 ? 0.88 : 0.96)
  const projectPoint = (dxS: number, dyS: number) => ({
    x: viewport.w * 0.5 + dxS * S,
    y: viewport.h * 0.5 + dyS * S,
  })

  // Compute clamped desktop callout card geometry
  const cardW = Math.min(316, Math.max(272, viewport.w * 0.24))
  const cardH = activeNode?.chips ? 196 : 148
  let anchorPx = { x: 0, y: 0 }
  let elbowPx = { x: 0, y: 0 }
  let cardPos = { x: 36, y: 112 }
  let connectPx = { x: 0, y: 0 }

  if (activeNode) {
    const anchor = activeNode.anchors[activeStage]
    if (anchor) {
      anchorPx = projectPoint(anchor.dxS, anchor.dyS)
      const dir = anchor.cardSide === 'left' ? -1 : 1
      elbowPx = {
        x: anchorPx.x + dir * 34,
        y: anchorPx.y - 22,
      }
      const rawX = dir === 1 ? elbowPx.x + 22 : elbowPx.x - cardW - 22
      const rawY = elbowPx.y - 34

      let clampedX = Math.max(32, Math.min(viewport.w - cardW - 32, rawX))
      let clampedY = Math.max(100, Math.min(viewport.h - cardH - 86, rawY))

      // Stage-aware exclusion zones so cards never cover headlines or CTAs
      if (activeStage === 0) {
        if (clampedX < 520 && clampedY + cardH > viewport.h * 0.24 && clampedY < viewport.h * 0.72) {
          clampedY = Math.min(viewport.h - cardH - 86, viewport.h * 0.74)
        }
        if (clampedX + cardW > viewport.w - 450 && clampedY < viewport.h * 0.56) {
          clampedY = Math.min(viewport.h - cardH - 86, viewport.h * 0.6)
        }
      } else if (activeStage === 1) {
        if (clampedX < 460 && clampedY + cardH > viewport.h * 0.5 - 175 && clampedY < viewport.h * 0.5 + 175) {
          clampedY =
            anchorPx.y < viewport.h * 0.5
              ? Math.max(100, viewport.h * 0.5 - 190 - cardH)
              : Math.min(viewport.h - cardH - 86, viewport.h * 0.5 + 185)
        }
      } else if (activeStage === 3 && viewport.w >= 1340) {
        clampedX =
          dir === -1
            ? Math.max(24, (viewport.w - 860) * 0.5 - cardW - 18)
            : Math.min(viewport.w - cardW - 24, (viewport.w + 860) * 0.5 + 18)
      }

      cardPos = { x: clampedX, y: clampedY }
      connectPx = {
        x: dir === 1 ? cardPos.x : cardPos.x + cardW,
        y: Math.max(cardPos.y + 22, Math.min(cardPos.y + cardH - 22, elbowPx.y)),
      }
    }
  }

  return (
    <div className="fixed inset-0 z-[35] pointer-events-none select-none">
      {/* Sleek amber-glass optical markers directly on the golden 3D strands */}
      {stageNodes.map((node) => {
        const anchor = node.anchors[activeStage]
        if (!anchor) return null
        const pt = projectPoint(anchor.dxS, anchor.dyS)
        const isActive = node.id === activeId

        return (
          <button
            key={node.id}
            type="button"
            onPointerEnter={() => {
              if (!isTouchDevice) setHoveredId(node.id)
            }}
            onPointerLeave={() => {
              if (!isTouchDevice) setHoveredId((curr) => (curr === node.id ? null : curr))
            }}
            onClick={() => {
              setPinned((curr) =>
                curr && curr.id === node.id && curr.stage === activeStage
                  ? null
                  : { id: node.id, stage: activeStage },
              )
            }}
            aria-label={`Inspect ${node.title}: ${node.metric}`}
            aria-pressed={isActive}
            style={{
              left: `${pt.x}px`,
              top: `${pt.y}px`,
            }}
            data-interactive-surface="true"
            className={`group pressable absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center bg-transparent border-0 p-0 cursor-pointer pointer-events-auto ${
              isActive ? 'scale-115' : 'hover:scale-115'
            }`}
          >
            {/* Soft warm-amber atmospheric pulse */}
            <span
              aria-hidden="true"
              className="absolute w-7 h-7 rounded-full bg-[#F5A623]/28 shadow-[0_0_14px_2px_rgba(229,154,43,0.45)] hotspot-halo"
            />
            {/* Translucent amber-glass optical ring */}
            <span
              aria-hidden="true"
              className={`relative flex items-center justify-center w-[18px] h-[18px] rounded-full border transition-all duration-200 ${
                isActive
                  ? 'border-[#8C4D06] bg-[#FFF8E6] shadow-[0_2px_10px_rgba(140,77,6,0.4)]'
                  : 'border-[#B4690E]/75 bg-[#FFF8E6]/85 shadow-[0_2px_8px_rgba(140,77,6,0.28)] group-hover:border-[#8C4D06] group-hover:bg-[#FFF8E6]'
              }`}
            >
              {/* Crisp glowing amber core */}
              <span
                className={`block rounded-full transition-all duration-200 ${
                  isActive
                    ? 'w-2 h-2 bg-[#8C4D06]'
                    : 'w-1.5 h-1.5 bg-[#C97A14] group-hover:w-2 group-hover:h-2'
                }`}
              />
            </span>
          </button>
        )
      })}

      {/* Desktop SVG hairline leader line + redesigned warm-white info card */}
      {activeNode && viewport.w >= 768 && (
        <>
          <svg
            aria-hidden="true"
            className="fixed inset-0 w-full h-full pointer-events-none"
          >
            <polyline
              points={`${anchorPx.x},${anchorPx.y} ${elbowPx.x},${elbowPx.y} ${connectPx.x},${connectPx.y}`}
              fill="none"
              stroke="rgba(140, 77, 6, 0.7)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle
              cx={connectPx.x}
              cy={connectPx.y}
              r="3.5"
              fill="#F5A623"
              stroke="#2A1A08"
              strokeWidth="1.5"
            />
          </svg>

          <div
            key={activeNode.id}
            role="status"
            style={{
              left: `${cardPos.x}px`,
              top: `${cardPos.y}px`,
              width: `${cardW}px`,
              transformOrigin:
                activeNode.anchors[activeStage]?.cardSide === 'left'
                  ? 'right center'
                  : 'left center',
            }}
            data-interactive-surface="true"
            className="fixed telemetry-popover iris-glass rounded-2xl px-5 py-4 text-left pointer-events-auto"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center rounded-full bg-[#FFF3D6] border border-[#E59A2B]/60 px-2.5 py-0.5 font-mono-hud text-[11px] font-semibold tracking-[0.05em] text-[#8C4D06]">
                {activeNode.metric}
              </span>
              {effectivePinnedId === activeNode.id && (
                <button
                  type="button"
                  onClick={() => {
                    setPinned(null)
                    setHoveredId(null)
                  }}
                  aria-label="Close details"
                  className="p-1 rounded-full text-[#534940] hover:text-[#221D19] hover:bg-[#241B14]/8 bg-transparent border-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="font-display text-[16.5px] font-bold tracking-[-0.015em] text-[#221D19] leading-snug mb-1.5">
              {activeNode.title}
            </div>
            <p className="text-[13.5px] leading-[1.55] text-[#3B332C] m-0">
              {activeNode.explanation}
            </p>

            {activeNode.chips && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {activeNode.chips.map((chip) => (
                  <span
                    key={chip}
                    className="text-[11px] font-semibold bg-[#F3EFE6] text-[#352E24] border border-[#8C4D06]/20 rounded-md px-2 py-0.5"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Mobile bottom sheet when a hotspot is tapped */}
      {activeNode && viewport.w < 768 && (
        <div
          className="fixed bottom-4 left-4 right-4 iris-glass rounded-2xl p-4 pointer-events-auto"
          data-interactive-surface="true"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center rounded-full bg-[#FFF3D6] border border-[#E59A2B]/60 px-2.5 py-0.5 font-mono-hud text-[10.5px] font-semibold text-[#8C4D06]">
              {activeNode.metric}
            </span>
            <button
              type="button"
              onClick={() => {
                setPinned(null)
                setHoveredId(null)
              }}
              aria-label="Close details"
              className="p-1 rounded-full text-[#534940] bg-transparent border-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="font-display text-[15.5px] font-bold text-[#221D19] mb-1">
            {activeNode.title}
          </div>
          <p className="text-[13px] leading-snug text-[#3B332C] m-0">{activeNode.explanation}</p>
        </div>
      )}
    </div>
  )
}
