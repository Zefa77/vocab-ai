import { useCallback, useEffect, useRef, useState } from 'react'
import { AI_INSPECTION_NODES } from '@/data/prompterData'
import type { InspectionNode, StageIndex } from '@/data/prompterData'

interface AITelemetryOverlayProps {
  activeStage: StageIndex
  onDiscoveredCountChange: (count: number) => void
}

export function AITelemetryOverlay({
  activeStage,
  onDiscoveredCountChange,
}: AITelemetryOverlayProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [discovered, setDiscovered] = useState<Set<string>>(() => new Set())
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }))
  const [hasMoved, setHasMoved] = useState(false)
  const [isTouchDevice] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: none), (pointer: coarse)').matches,
  )

  const activeIdRef = useRef<string | null>(null)
  const switchTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight })
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    onDiscoveredCountChange(discovered.size)
  }, [discovered.size, onDiscoveredCountChange])

  const markDiscovered = useCallback((id: string) => {
    setDiscovered((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }, [])

  const activateNode = useCallback(
    (id: string | null) => {
      activeIdRef.current = id
      setActiveId(id)
      if (id) markDiscovered(id)
    },
    [markDiscovered],
  )

  // In Stage B (Iris Core), softly preview NODE_01 if the user hasn't moved yet
  useEffect(() => {
    if (activeStage === 1 && !hasMoved && !isTouchDevice) {
      const t = window.setTimeout(() => {
        if (!activeIdRef.current) {
          activateNode(AI_INSPECTION_NODES[0].id)
        }
      }, 850)
      return () => window.clearTimeout(t)
    }
  }, [activeStage, hasMoved, isTouchDevice, activateNode])

  // Pointer-reactive sector detection: moving across the AI background reveals AI info
  useEffect(() => {
    if (isTouchDevice) return

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      setHasMoved(true)

      // Yield cleanly when hovering interactive foreground controls
      const target = e.target as Element | null
      if (target?.closest('[data-interactive-surface="true"]')) {
        if (activeIdRef.current) activateNode(null)
        return
      }

      // Pause hover popups in Stage C (Examples card) so it stays calm
      if (activeStage === 2) {
        if (activeIdRef.current) activateNode(null)
        return
      }

      const vw = Math.max(window.innerWidth, 1)
      const vh = Math.max(window.innerHeight, 1)
      const nx = e.clientX / vw
      const ny = e.clientY / vh
      const aspect = vw / vh

      let best: InspectionNode | null = null
      let bestScore = Infinity

      for (const node of AI_INSPECTION_NODES) {
        let score = Math.hypot((nx - node.anchorX) * aspect, ny - node.anchorY)
        if (node.id === activeIdRef.current) {
          score -= 0.06 // hysteresis stickiness
        }
        if (score < bestScore) {
          bestScore = score
          best = node
        }
      }

      // In Stage B (Iris Core) anywhere across the AI reveals the closest node;
      // in Stages A & D, moving within a generous radius around the AI or nodes reveals them
      const threshold = activeStage === 1 ? 0.62 : 0.44
      const nextId = best && bestScore < threshold ? best.id : null

      if (nextId !== activeIdRef.current) {
        if (switchTimerRef.current !== null) {
          window.clearTimeout(switchTimerRef.current)
        }
        switchTimerRef.current = window.setTimeout(() => {
          activateNode(nextId)
        }, 38)
      }
    }

    const onPointerLeave = () => {
      if (switchTimerRef.current !== null) window.clearTimeout(switchTimerRef.current)
      activateNode(null)
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)
    return () => {
      if (switchTimerRef.current !== null) window.clearTimeout(switchTimerRef.current)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [activeStage, isTouchDevice, activateNode])

  const effectiveActiveId = activeStage === 2 ? null : activeId
  const activeNode = effectiveActiveId
    ? AI_INSPECTION_NODES.find((n) => n.id === effectiveActiveId) ?? null
    : null

  // Compute clamped desktop callout geometry
  const cardW = Math.min(276, Math.max(220, viewport.w - 48))
  const cardH = 128
  let anchorPx = { x: 0, y: 0 }
  let elbowPx = { x: 0, y: 0 }
  let cardPos = { x: 24, y: 96 }
  let connectPx = { x: 0, y: 0 }

  if (activeNode) {
    anchorPx = {
      x: activeNode.anchorX * viewport.w,
      y: activeNode.anchorY * viewport.h,
    }
    const dir = activeNode.cardSide === 'left' ? -1 : 1
    elbowPx = {
      x: anchorPx.x + dir * 28,
      y: anchorPx.y - 20,
    }
    const rawCardX =
      dir === 1 ? elbowPx.x + 18 : elbowPx.x - cardW - 18
    const rawCardY = elbowPx.y - 26

    cardPos = {
      x: Math.max(36, Math.min(viewport.w - cardW - 148, rawCardX)),
      y: Math.max(96, Math.min(viewport.h - cardH - 96, rawCardY)),
    }
    connectPx = {
      x: dir === 1 ? cardPos.x : cardPos.x + cardW,
      y: Math.max(cardPos.y + 18, Math.min(cardPos.y + cardH - 18, elbowPx.y)),
    }
  }

  const markerOpacity =
    activeStage === 1 ? 0.92 : activeStage === 2 ? 0.16 : 0.45

  const cycleNode = (delta: number) => {
    const idx = activeId
      ? AI_INSPECTION_NODES.findIndex((n) => n.id === activeId)
      : -1
    const nextIdx =
      (idx + delta + AI_INSPECTION_NODES.length) % AI_INSPECTION_NODES.length
    activateNode(AI_INSPECTION_NODES[nextIdx].id)
  }

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Subtle architectural radar crosshairs around the AI field */}
      {AI_INSPECTION_NODES.map((node) => {
        const isActive = node.id === activeId
        const isSeen = discovered.has(node.id)
        return (
          <button
            key={node.id}
            type="button"
            onClick={() => activateNode(isActive ? null : node.id)}
            onFocus={() => activateNode(node.id)}
            aria-label={`Inspect ${node.title}: ${node.metric}`}
            aria-pressed={isActive}
            style={{
              left: `${node.anchorX * 100}%`,
              top: `${node.anchorY * 100}%`,
              opacity: isActive ? 1 : markerOpacity,
            }}
            className="hidden md:flex absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 items-center justify-center bg-transparent border-0 p-0 cursor-pointer pointer-events-auto transition-opacity duration-300"
          >
            {isActive && (
              <span className="absolute w-5 h-5 rounded-full border border-[#7D4D0B]/70 telemetry-pulse" />
            )}
            <span
              className={`block rounded-full transition-all duration-200 ${
                isActive
                  ? 'w-2.5 h-2.5 bg-[#7D4D0B] ring-2 ring-[#E6A84C]/60'
                  : isSeen
                    ? 'w-2 h-2 bg-[#1A1B1C]/70'
                    : 'w-1.5 h-1.5 bg-[#1A1B1C]/40 hover:bg-[#1A1B1C]'
              }`}
            />
          </button>
        )
      })}

      {/* Desktop SVG hairline leader line + focused callout card */}
      {activeNode && viewport.w >= 768 && (
        <>
          <svg
            aria-hidden="true"
            className="fixed inset-0 w-full h-full pointer-events-none"
          >
            <polyline
              points={`${anchorPx.x},${anchorPx.y} ${elbowPx.x},${elbowPx.y} ${connectPx.x},${connectPx.y}`}
              fill="none"
              stroke="rgba(26, 27, 28, 0.42)"
              strokeWidth="1"
            />
            <circle cx={connectPx.x} cy={connectPx.y} r="2.2" fill="#7D4D0B" />
          </svg>

          <div
            role="status"
            style={{
              left: `${cardPos.x}px`,
              top: `${cardPos.y}px`,
              width: `${cardW}px`,
            }}
            className="fixed iris-glass rounded-xl p-3.5 text-left transition-all duration-200 pointer-events-none"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-mono-hud text-[10px] tracking-[0.12em] text-[#7D4D0B] font-medium">
                {activeNode.tag}
              </span>
              <span className="font-mono-hud text-[10px] tracking-[0.08em] text-[#1A1B1C] font-medium">
                {activeNode.metric}
              </span>
            </div>
            <div className="text-[13px] font-semibold tracking-[-0.01em] text-[#1A1B1C] mb-1">
              {activeNode.title}
            </div>
            <p className="text-[11.5px] leading-[1.45] text-[#4A4C4E] m-0">
              {activeNode.explanation}
            </p>
          </div>
        </>
      )}

      {/* Subtle architectural move cue in Stage B (auto-fades after exploring 2+ nodes) */}
      {activeStage === 1 && discovered.size < 2 && !isTouchDevice && (
        <div className="hidden md:flex fixed bottom-4 left-1/2 -translate-x-1/2 items-center gap-2 font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#4A4C4E] pointer-events-none">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#7D4D0B]" />
          <span>Move cursor across the AI to inspect</span>
        </div>
      )}

      {/* Mobile / Touch bottom telemetry inspector strip (Stage B) */}
      {isTouchDevice && activeStage === 1 && (
        <div
          className="md:hidden fixed bottom-14 left-4 right-4 iris-glass rounded-xl p-3 pointer-events-auto"
          data-interactive-surface="true"
        >
          {activeNode ? (
            <>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono-hud text-[10px] tracking-[0.1em] text-[#7D4D0B] font-medium">
                  {activeNode.tag} // {activeNode.metric}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => cycleNode(-1)}
                    className="font-mono-hud text-xs px-1.5 py-0.5 text-[#1A1B1C] bg-transparent border border-[#1A1B1C]/25 rounded cursor-pointer"
                    aria-label="Previous AI node"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleNode(1)}
                    className="font-mono-hud text-xs px-1.5 py-0.5 text-[#1A1B1C] bg-transparent border border-[#1A1B1C]/25 rounded cursor-pointer"
                    aria-label="Next AI node"
                  >
                    →
                  </button>
                </div>
              </div>
              <div className="text-xs font-semibold text-[#1A1B1C] mb-0.5">
                {activeNode.title}
              </div>
              <p className="text-[11px] leading-snug text-[#4A4C4E] m-0">
                {activeNode.explanation}
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={() => activateNode(AI_INSPECTION_NODES[0].id)}
              className="w-full font-mono-hud text-[11px] tracking-[0.1em] uppercase text-[#1A1B1C] bg-transparent border-0 py-1 cursor-pointer"
            >
              Tap to inspect Prompter v1 internals →
            </button>
          )}
        </div>
      )}
    </div>
  )
}
