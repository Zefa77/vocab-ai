import type { ComponentType } from 'react'
import type { LucideProps } from 'lucide-react'

type Icon = ComponentType<LucideProps>

interface Node {
  label: string
  icon: Icon
}

interface Props {
  hub: Node
  left: Node
  right: Node
  chips?: string[]
  id: string
}

/** 2:1 isometric slab. (cx,cy) = centre of the top face. */
function Slab({ cx, cy, a, h, id, glow = false }: { cx: number; cy: number; a: number; h: number; id: string; glow?: boolean }) {
  const T = [cx, cy - a / 2]
  const R = [cx + a, cy]
  const B = [cx, cy + a / 2]
  const L = [cx - a, cy]
  const p = (pts: number[][]) => pts.map((q) => q.join(',')).join(' ')
  return (
    <g>
      {glow && <ellipse cx={cx} cy={cy + h + 6} rx={a * 1.25} ry={a * 0.55} fill={`url(#${id}-floor)`} />}
      <polygon points={p([L, B, [B[0], B[1] + h], [L[0], L[1] + h]])} fill="#0a1f17" stroke="rgba(94,242,176,0.35)" strokeWidth="1" />
      <polygon points={p([B, R, [R[0], R[1] + h], [B[0], B[1] + h]])} fill="#06130e" stroke="rgba(94,242,176,0.3)" strokeWidth="1" />
      <polygon points={p([T, R, B, L])} fill={`url(#${id}-top)`} stroke="rgba(150,255,205,0.7)" strokeWidth="1.2" />
      {/* lit edge */}
      <polyline points={p([L, B, R])} fill="none" stroke="#7dffc6" strokeWidth="1.4" opacity="0.8" />
      {/* status LEDs on the left face */}
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={L[0] + 12 + i * 7} cy={L[1] + h * 0.55 + 6 + i * 3.5} r="1.6" fill="#5ef2b0" opacity={0.9 - i * 0.25} />
      ))}
    </g>
  )
}

function FaceLabel({ x, y, text, size = 15 }: { x: number; y: number; text: string; size?: number }) {
  // text laid onto the left face (slopes down-right at 2:1)
  return (
    <text
      transform={`translate(${x} ${y}) matrix(1 0.5 0 1 0 0)`}
      fill="#e9fff5"
      fontFamily="Inter Tight, sans-serif"
      fontWeight={700}
      fontSize={size}
      letterSpacing="1.5"
    >
      {text}
    </text>
  )
}

function TopIcon({ cx, cy, icon: I, s = 30 }: { cx: number; cy: number; icon: Icon; s?: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) matrix(1 0.5 -1 0.5 0 0)`}>
      <I x={-s / 2} y={-s / 2} width={s} height={s} color="#a8f5d2" strokeWidth={2} />
    </g>
  )
}

export function IsoScene({ hub, left, right, chips = [], id }: Props) {
  return (
    <svg viewBox="0 0 600 430" className="h-auto w-full" role="img" aria-label={`${left.label} to ${hub.label} to ${right.label}`}>
      <defs>
        <linearGradient id={`${id}-top`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1c4a37" />
          <stop offset="1" stopColor="#0b2219" />
        </linearGradient>
        <radialGradient id={`${id}-floor`}>
          <stop offset="0" stopColor="rgba(94,242,176,0.35)" />
          <stop offset="1" stopColor="rgba(94,242,176,0)" />
        </radialGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <pattern id={`${id}-dots`} width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="rgba(168,245,210,0.35)" />
        </pattern>
      </defs>

      {/* connecting tube */}
      <path d="M150 300 C 150 380, 300 400, 420 330" fill="none" stroke="#0d241b" strokeWidth="16" strokeLinecap="round" />
      <path d="M150 300 C 150 380, 300 400, 420 330" fill="none" stroke="rgba(94,242,176,0.35)" strokeWidth="16" strokeLinecap="round" opacity="0.25" />
      <path d="M150 300 C 150 380, 300 400, 420 330" fill="none" stroke="#7dffc6" strokeWidth="2" className="flow-line" />
      <path d="M300 150 C 220 150, 160 200, 150 250" fill="none" stroke="#7dffc6" strokeWidth="1.5" className="flow-line" opacity="0.7" />
      <path d="M330 170 C 420 180, 440 230, 430 270" fill="none" stroke="#7dffc6" strokeWidth="1.5" className="flow-line" opacity="0.7" />

      {/* floating arrow markers */}
      {[
        [120, 120],
        [470, 110],
        [520, 250],
        [90, 380],
        [330, 400],
        [250, 70],
      ].map(([x, y], i) => (
        <polygon
          key={i}
          points={`${x},${y} ${x + 9},${y + 5} ${x},${y + 10}`}
          fill="#5ef2b0"
          opacity="0.75"
          className="float-y"
          style={{ ['--d' as string]: `${i * 0.4}s` }}
        />
      ))}

      {/* left node */}
      <g className="float-y" style={{ ['--d' as string]: '0.3s' }}>
        <Slab cx={150} cy={270} a={78} h={26} id={id} glow />
        <FaceLabel x={100} y={292} text={left.label} size={13} />
        {/* stacked docs */}
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${92 + i * 22} ${170 + i * 14}) matrix(1 -0.5 0 1 0 0)`}>
            <rect width="56" height="62" rx="5" fill="#0d2a1f" stroke="rgba(150,255,205,0.7)" strokeWidth="1.2" />
            <rect x="8" y="10" width="30" height="4" rx="2" fill="#7dffc6" opacity="0.9" />
            <rect x="8" y="20" width="40" height="3" rx="1.5" fill="#a8f5d2" opacity="0.45" />
            <rect x="8" y="28" width="34" height="3" rx="1.5" fill="#a8f5d2" opacity="0.45" />
            {chips[i] && (
              <text x="8" y="50" fill="#5ef2b0" fontFamily="JetBrains Mono, monospace" fontSize="9" fontWeight="600">
                {chips[i]}
              </text>
            )}
          </g>
        ))}
      </g>

      {/* right node */}
      <g className="float-y" style={{ ['--d' as string]: '0.9s' }}>
        <Slab cx={440} cy={290} a={82} h={26} id={id} glow />
        <FaceLabel x={388} y={312} text={right.label} size={13} />
        <g transform="translate(410 190) matrix(1 -0.5 0 1 0 0)">
          <rect width="62" height="70" rx="6" fill="#0d2a1f" stroke="rgba(150,255,205,0.7)" strokeWidth="1.2" />
          <rect x="9" y="12" width="36" height="4" rx="2" fill="#7dffc6" />
          <rect x="9" y="23" width="44" height="3" rx="1.5" fill="#a8f5d2" opacity="0.45" />
          <rect x="9" y="31" width="30" height="3" rx="1.5" fill="#a8f5d2" opacity="0.45" />
        </g>
        <g filter={`url(#${id}-glow)`}>
          <ellipse cx="470" cy="268" rx="16" ry="9" fill="#5ef2b0" />
          <TopIcon cx={470} cy={266} icon={right.icon} s={16} />
        </g>
      </g>

      {/* hub */}
      <g className="float-y">
        <Slab cx={300} cy={135} a={92} h={34} id={id} glow />
        <polygon points="300,98 360,128 300,158 240,128" fill={`url(#${id}-dots)`} opacity="0.8" />
        <g filter={`url(#${id}-glow)`}>
          <TopIcon cx={300} cy={118} icon={hub.icon} s={34} />
        </g>
        <text x="300" y="160" textAnchor="middle" fill="#f2fff9" fontFamily="Inter Tight, sans-serif" fontWeight={800} fontSize="15" letterSpacing="2">
          {hub.label}
        </text>
      </g>
    </svg>
  )
}
