import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MissionStrip } from './MissionStrip'
import { CBSound } from '../../lib/audio'
import { dowOf } from '../../lib/date'
import { MC } from '../../design-system'

// jsdom normalises inline hex colors to rgb() when read back via el.style.background.
function hexToRgb(hex: string): string {
  const n = hex.replace('#', '')
  const r = parseInt(n.slice(0, 2), 16)
  const g = parseInt(n.slice(2, 4), 16)
  const b = parseInt(n.slice(4, 6), 16)
  return `rgb(${r}, ${g}, ${b})`
}

vi.mock('../../lib/audio', () => ({ CBSound: { play: vi.fn() } }))

const crew = [
  { id: 'leo', name: 'Leo', avatar: 'data:,a', color: '#e8362a' },
  { id: 'mia', name: 'Mia', avatar: 'data:,b', color: '#2b6fd6' },
]

const travelers = [
  { child: crew[0], speciesKey: 'sabertiger', pct: 15 },
  { child: crew[1], speciesKey: 'gearwolf', pct: 40 },
]

const stats = { pct: 15, lucky: false }

describe('MissionStrip', () => {
  beforeEach(() => vi.mocked(CBSound.play).mockClear())

  it("captions today as TODAY'S JOURNEY and shows percent", () => {
    render(
      <MissionStrip selectedDay={dowOf()} filteredChild={undefined} travelers={travelers} stats={stats} />,
    )
    expect(screen.getByText("TODAY'S JOURNEY")).toBeInTheDocument()
    expect(screen.getByText('15%')).toBeInTheDocument()
    expect(screen.queryByText(/★/)).toBeNull()
  })

  it('captions another day by name', () => {
    const other = dowOf() === 'Mon' ? 'Tue' : 'Mon'
    render(
      <MissionStrip selectedDay={other} filteredChild={undefined} travelers={travelers} stats={stats} />,
    )
    expect(screen.getByText(new RegExp("'S JOURNEY"))).not.toHaveTextContent("TODAY'S")
  })

  it("captions a filtered child's journey and shows them solo", () => {
    render(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={crew[0]}
        travelers={[travelers[0]]}
        stats={stats}
      />,
    )
    expect(screen.getByText("LEO'S JOURNEY")).toBeInTheDocument()
    expect(screen.getAllByTestId('journey-traveler')).toHaveLength(1)
  })

  it('renders a traveler per crew member in family view', () => {
    render(
      <MissionStrip selectedDay={dowOf()} filteredChild={undefined} travelers={travelers} stats={stats} />,
    )
    expect(screen.getAllByTestId('journey-traveler')).toHaveLength(2)
    expect(screen.getByTestId('companion-journey')).toBeInTheDocument()
  })

  it('plays a whoosh when pct increases, not when it falls or holds', () => {
    const { rerender } = render(
      <MissionStrip selectedDay={dowOf()} filteredChild={undefined} travelers={travelers} stats={stats} />,
    )
    expect(CBSound.play).not.toHaveBeenCalled()
    rerender(
      <MissionStrip selectedDay={dowOf()} filteredChild={undefined} travelers={travelers} stats={{ pct: 30, lucky: false }} />,
    )
    expect(CBSound.play).toHaveBeenCalledWith('whoosh')
    vi.mocked(CBSound.play).mockClear()
    rerender(
      <MissionStrip selectedDay={dowOf()} filteredChild={undefined} travelers={travelers} stats={{ pct: 22, lucky: false }} />,
    )
    expect(CBSound.play).not.toHaveBeenCalled()
  })

  it('stays silent when pct jumps because the day or filter changed', () => {
    const today = dowOf()
    const other = today === 'Mon' ? 'Tue' : 'Mon'
    const { rerender } = render(
      <MissionStrip selectedDay={today} filteredChild={undefined} travelers={travelers} stats={stats} />,
    )
    rerender(
      <MissionStrip selectedDay={other} filteredChild={undefined} travelers={travelers} stats={{ pct: 90, lucky: false }} />,
    )
    expect(CBSound.play).not.toHaveBeenCalled()
    rerender(
      <MissionStrip
        selectedDay={other}
        filteredChild={crew[1]}
        travelers={[travelers[1]]}
        stats={{ pct: 95, lucky: false }}
      />,
    )
    expect(CBSound.play).not.toHaveBeenCalled()
    rerender(
      <MissionStrip
        selectedDay={other}
        filteredChild={crew[1]}
        travelers={[travelers[1]]}
        stats={{ pct: 99, lucky: false }}
      />,
    )
    expect(CBSound.play).toHaveBeenCalledWith('whoosh')
  })

  it('is labelled with its caption (region name follows day/filter)', () => {
    const { rerender } = render(
      <MissionStrip selectedDay={dowOf()} filteredChild={undefined} travelers={travelers} stats={stats} />,
    )
    expect(screen.getByRole('region')).toHaveAccessibleName("TODAY'S JOURNEY")
    rerender(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={crew[0]}
        travelers={[travelers[0]]}
        stats={stats}
      />,
    )
    expect(screen.getByRole('region')).toHaveAccessibleName("LEO'S JOURNEY")
  })

  it('is a tall panel with companion journey scene', () => {
    render(
      <MissionStrip selectedDay={dowOf()} filteredChild={undefined} travelers={travelers} stats={stats} />,
    )
    const region = screen.getByRole('region')
    expect(region.className).toMatch(/h-28/)
    expect(region.className).toMatch(/sm:h-36/)
    expect(screen.getByTestId('companion-journey')).toBeInTheDocument()
    expect(screen.getAllByTestId('journey-crystal').length).toBeGreaterThanOrEqual(3)
    expect(screen.getByTestId('journey-goal')).toBeInTheDocument()
  })

  it('marks victory when pct hits 100, tints the panel MC.warm, and shows 6 sparkles', () => {
    render(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={undefined}
        travelers={travelers.map((t) => ({ ...t, pct: 100 }))}
        stats={{ pct: 100, lucky: false }}
      />,
    )
    const region = screen.getByRole('region')
    expect(region).toHaveAttribute('data-victory')
    expect(region.style.background).toBe(hexToRgb(MC.warm))
    const sparkles = screen.getByTestId('victory-sparkles')
    expect(sparkles).toHaveAttribute('aria-hidden')
    expect(within(sparkles).getAllByText('★')).toHaveLength(6)
  })

  it('spreads the 6 victory sparkles across the panel instead of clumping in one row (#77 B2)', () => {
    render(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={undefined}
        travelers={travelers.map((t) => ({ ...t, pct: 100 }))}
        stats={{ pct: 100, lucky: false }}
      />,
    )
    const stars = within(screen.getByTestId('victory-sparkles')).getAllByText('★')
    const lefts = new Set(stars.map((s) => (s as HTMLElement).style.left))
    const tops = new Set(stars.map((s) => (s as HTMLElement).style.top))
    expect(lefts.size).toBeGreaterThanOrEqual(3)
    expect(tops.size).toBeGreaterThanOrEqual(2)
  })

  it('shows no victory chrome below 100%', () => {
    render(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={undefined}
        travelers={travelers.map((t) => ({ ...t, pct: 60 }))}
        stats={{ pct: 60, lucky: false }}
      />,
    )
    const region = screen.getByRole('region')
    expect(region).not.toHaveAttribute('data-victory')
    expect(region.style.background).toBe(hexToRgb(MC.paper))
    expect(screen.queryByTestId('victory-sparkles')).toBeNull()
  })

  it('audit #77: at victory, a gearwolf traveler still shows its idle sheet, not a missing celebrate clip', () => {
    render(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={undefined}
        travelers={[{ child: crew[1], speciesKey: 'gearwolf', pct: 100 }]}
        stats={{ pct: 100, lucky: false }}
      />,
    )
    const traveler = screen.getByTestId('journey-traveler')
    // CBSprite always renders a hidden probe <img src={clip.src}> regardless of load
    // state — that src is the observable proof of which clip resolved.
    const img = within(traveler).getByAltText('', { exact: true }) as HTMLImageElement
    expect(img.src).toContain('/sprites/gearwolf/idle.png')
    expect(img.src).not.toContain('celebrate')
  })

  it('shows the lucky stamp and data-lucky when stats.lucky is true (#78)', () => {
    render(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={undefined}
        travelers={travelers}
        stats={{ pct: 15, lucky: true }}
      />,
    )
    const region = screen.getByRole('region')
    expect(region).toHaveAttribute('data-lucky')
    const stamp = screen.getByTestId('lucky-stamp')
    expect(stamp).toHaveAccessibleName(/lucky day/i)
  })

  it('shows no lucky stamp when the day is not lucky', () => {
    render(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={undefined}
        travelers={travelers}
        stats={{ pct: 15, lucky: false }}
      />,
    )
    expect(screen.getByRole('region')).not.toHaveAttribute('data-lucky')
    expect(screen.queryByTestId('lucky-stamp')).toBeNull()
  })
})
