import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MissionStrip } from './MissionStrip'
import { CBSound } from '../../lib/audio'
import { dowOf } from '../../lib/date'

vi.mock('../../lib/audio', () => ({ CBSound: { play: vi.fn() } }))

const crew = [
  { id: 'leo', name: 'Leo', avatar: 'data:,a', color: '#e8362a' },
  { id: 'mia', name: 'Mia', avatar: 'data:,b', color: '#2b6fd6' },
]

const travelers = [
  { child: crew[0], speciesKey: 'sabertiger', pct: 15 },
  { child: crew[1], speciesKey: 'gearwolf', pct: 40 },
]

const stats = { pct: 15 }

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
      <MissionStrip selectedDay={dowOf()} filteredChild={undefined} travelers={travelers} stats={{ pct: 30 }} />,
    )
    expect(CBSound.play).toHaveBeenCalledWith('whoosh')
    vi.mocked(CBSound.play).mockClear()
    rerender(
      <MissionStrip selectedDay={dowOf()} filteredChild={undefined} travelers={travelers} stats={{ pct: 22 }} />,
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
      <MissionStrip selectedDay={other} filteredChild={undefined} travelers={travelers} stats={{ pct: 90 }} />,
    )
    expect(CBSound.play).not.toHaveBeenCalled()
    rerender(
      <MissionStrip
        selectedDay={other}
        filteredChild={crew[1]}
        travelers={[travelers[1]]}
        stats={{ pct: 95 }}
      />,
    )
    expect(CBSound.play).not.toHaveBeenCalled()
    rerender(
      <MissionStrip
        selectedDay={other}
        filteredChild={crew[1]}
        travelers={[travelers[1]]}
        stats={{ pct: 99 }}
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

  it('marks victory when pct hits 100', () => {
    render(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={undefined}
        travelers={travelers.map((t) => ({ ...t, pct: 100 }))}
        stats={{ pct: 100 }}
      />,
    )
    expect(screen.getByRole('region')).toHaveAttribute('data-victory')
  })
})
