import { MC, MC_BLOCKS } from '../../design-system'

export interface MissionMode {
  id: 'micro' | 'quick' | 'deep' | 'hero'
  label: string
  minutes: number
  stars: number
  icon: string
  color: string
}

export const MISSION_MODES: readonly MissionMode[] = [
  { id: 'micro', label: 'MICRO', minutes: 5, stars: 2, icon: '⚡', color: MC_BLOCKS.morning },
  { id: 'quick', label: 'QUICK', minutes: 10, stars: 4, icon: '🛸', color: MC.core },
  { id: 'deep', label: 'DEEP', minutes: 15, stars: 6, icon: '🌙', color: MC_BLOCKS.bedtime },
  { id: 'hero', label: 'HERO', minutes: 25, stars: 10, icon: '🦸', color: MC.gold },
]

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
