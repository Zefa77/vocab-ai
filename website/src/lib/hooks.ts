import { useEffect, useRef, useState, type RefObject } from 'react'

/** Adds `is-in` once the element enters the viewport (one-shot). */
export function useInView<T extends HTMLElement>(threshold = 0.25, rootMargin = '0px 0px -10% 0px') {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold, rootMargin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [threshold, rootMargin])
  return [ref, inView] as const
}

/** True while the element is (roughly) on screen — used to pause canvases. */
export function useVisible<T extends HTMLElement>(ref: RefObject<T | null>, rootMargin = '200px') {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, rootMargin])
  return visible
}

/**
 * Calls `onProgress(p)` every animation frame the value changes, where p goes
 * 0 → 1 as the (tall) element scrolls through a pinned viewport.
 */
export function useScrollProgress<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onProgress: (p: number) => void,
) {
  const cb = useRef(onProgress)
  cb.current = onProgress
  useEffect(() => {
    let raf = 0
    let last = -1
    const tick = () => {
      const el = ref.current
      if (el) {
        const r = el.getBoundingClientRect()
        const total = r.height - window.innerHeight
        const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0
        if (Math.abs(p - last) > 0.0005) {
          last = p
          cb.current(p)
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ref])
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** Remap p from [a,b] to [0,1], clamped. */
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
