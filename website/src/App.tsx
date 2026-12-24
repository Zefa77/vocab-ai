import { useEffect, useState } from 'react'
import { Nav } from '@/components/Nav'
import { Hero } from '@/components/hero/Hero'
import { FloatingWindow } from '@/components/sections/FloatingWindow'
import { Constellation } from '@/components/sections/Constellation'
import { Systems } from '@/components/sections/Systems'
import { Playground } from '@/components/sections/Playground'
import { DepthBand, Evals } from '@/components/sections/Evals'
import { Vault } from '@/components/sections/Vault'
import { Modes } from '@/components/sections/Modes'
import { Install } from '@/components/sections/Install'
import { prefersReducedMotion } from '@/lib/hooks'

export default function App() {
  const [navReady, setNavReady] = useState(() => prefersReducedMotion())

  useEffect(() => {
    if (navReady) return
    const t = setTimeout(() => setNavReady(true), 900)
    return () => clearTimeout(t)
  }, [navReady])

  return (
    <div className="grain relative min-h-screen bg-ink text-white">
      <Nav ready={navReady} />
      <main>
        <Hero />
        <FloatingWindow />
        <Constellation />
        <Systems />
        <Playground />
        <DepthBand />
        <Evals />
        <Vault />
        <Modes />
        <Install />
      </main>
    </div>
  )
}
