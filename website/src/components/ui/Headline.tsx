import type { ReactNode } from 'react'
import { useInView } from '@/lib/hooks'

export function Kicker({ children, icon, className = '' }: { children: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={`mono flex items-center gap-3 text-[10px] text-mint/80 ${className}`}>
      {icon && <span className="text-mint">{icon}</span>}
      {children}
    </div>
  )
}

/** Big uppercase headline + italic serif accent line, masked line reveal. */
export function Headline({
  title,
  accent,
  kicker,
  icon,
  className = '',
  size = 'xl',
  align = 'left',
}: {
  title: string[]
  accent?: string
  kicker?: string
  icon?: ReactNode
  className?: string
  size?: 'xl' | 'lg'
  align?: 'left' | 'right'
}) {
  const [ref, inView] = useInView<HTMLDivElement>(0.3)
  const fs = size === 'xl' ? 'text-[clamp(2.6rem,6.4vw,6.2rem)]' : 'text-[clamp(2.2rem,4.6vw,4.4rem)]'
  return (
    <div ref={ref} className={`${inView ? 'is-in' : ''} ${align === 'right' ? 'text-right' : ''} ${className}`}>
      {kicker && (
        <Kicker icon={icon} className={`fade-up mb-6 ${align === 'right' ? 'justify-end' : ''}`}>
          {kicker}
        </Kicker>
      )}
      <h2 className={`display ${fs}`}>
        {title.map((t, i) => (
          <span className="reveal-line" key={t}>
            <span className="chrome-text" style={{ ['--d' as string]: `${i * 90}ms` }}>
              {t}
            </span>
          </span>
        ))}
      </h2>
      {accent && (
        <div className={`${fs} leading-[1.02]`}>
          <span className="reveal-line">
            <span className="accent" style={{ ['--d' as string]: `${title.length * 90 + 60}ms` }}>
              {accent}
            </span>
          </span>
        </div>
      )}
    </div>
  )
}

/** Small two-line serif heading used inside feature rows. */
export function SubHeadline({ title, accent }: { title: string; accent: string }) {
  const [ref, inView] = useInView<HTMLHeadingElement>(0.4)
  return (
    <h3 ref={ref} className={`${inView ? 'is-in' : ''} text-[clamp(1.9rem,3vw,2.6rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-white`}>
      <span className="reveal-line">
        <span>{title}</span>
      </span>
      <span className="reveal-line">
        <span className="accent" style={{ ['--d' as string]: '90ms' }}>
          {accent}
        </span>
      </span>
    </h3>
  )
}

export function LiveTag({ children }: { children: ReactNode }) {
  return (
    <div className="mono flex items-center gap-2 text-[9.5px] text-white/45">
      {children}
    </div>
  )
}
