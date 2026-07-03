import { useEffect, useState } from 'react'

export interface Viewport {
  width: number
  /** Bottom tab bar layout. */
  phone: boolean
  /** Sidebar + rail layout. */
  rail: boolean
  /** Fewer grid columns. */
  narrow: boolean
}

function compute(width: number): Viewport {
  return { width, phone: width < 640, rail: width >= 640, narrow: width < 920 }
}

/** Tailwind breakpoints handle most responsive layout; this hook is only for the
 * few structural branches CSS can't express (sidebar vs. bottom-bar swap). */
export function useViewport(): Viewport {
  const [vp, setVp] = useState<Viewport>(() => compute(typeof window !== 'undefined' ? window.innerWidth : 1024))

  useEffect(() => {
    const onResize = () => setVp(compute(window.innerWidth))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return vp
}
