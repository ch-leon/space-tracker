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

const stats = { earned: 20, goal: 135, pct: 15, lucky: false }

describe('MissionStrip', () => {
  beforeEach(() => vi.mocked(CBSound.play).mockClear())

  it('captions today as TODAY\'S MISSION! and renders one ★ readout', () => {
    render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(screen.getByText("TODAY'S MISSION!")).toBeInTheDocument()
    expect(screen.getAllByText(/★\s*20\s*\/\s*135/)).toHaveLength(1)
  })

  it('captions another day by name', () => {
    const other = dowOf() === 'Mon' ? 'Tue' : 'Mon'
    render(<MissionStrip selectedDay={other} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(screen.getByText(new RegExp("'S MISSION!"))).not.toHaveTextContent("TODAY'S")
  })

  it("captions a filtered child's jar and rides them solo", () => {
    const { container } = render(<MissionStrip selectedDay={dowOf()} filteredChild={crew[0]} crew={crew} stats={stats} />)
    expect(screen.getByText("LEO'S JAR!")).toBeInTheDocument()
    expect(container.querySelectorAll('[data-testid="journey-passenger"]')).toHaveLength(1)
  })

  it('shows the lucky-day badge only on lucky days', () => {
    const { rerender } = render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(screen.queryByText(/LUCKY/)).toBeNull()
    rerender(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={{ ...stats, lucky: true }} />)
    expect(screen.getByText(/LUCKY/)).toBeInTheDocument()
  })

  it('plays a whoosh when pct increases, not when it falls or holds', () => {
    const { rerender } = render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(CBSound.play).not.toHaveBeenCalled()
    rerender(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={{ ...stats, pct: 30 }} />)
    expect(CBSound.play).toHaveBeenCalledWith('whoosh')
    vi.mocked(CBSound.play).mockClear()
    rerender(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={{ ...stats, pct: 22 }} />)
    expect(CBSound.play).not.toHaveBeenCalled()
  })

  it('stays silent when pct jumps because the day or filter changed', () => {
    const today = dowOf()
    const other = today === 'Mon' ? 'Tue' : 'Mon'
    const { rerender } = render(<MissionStrip selectedDay={today} filteredChild={undefined} crew={crew} stats={stats} />)
    rerender(<MissionStrip selectedDay={other} filteredChild={undefined} crew={crew} stats={{ ...stats, pct: 90 }} />)
    expect(CBSound.play).not.toHaveBeenCalled()
    rerender(<MissionStrip selectedDay={other} filteredChild={crew[1]} crew={crew} stats={{ ...stats, pct: 95 }} />)
    expect(CBSound.play).not.toHaveBeenCalled()
    // Same context again, genuine progress: sounds.
    rerender(<MissionStrip selectedDay={other} filteredChild={crew[1]} crew={crew} stats={{ ...stats, pct: 99 }} />)
    expect(CBSound.play).toHaveBeenCalledWith('whoosh')
  })

  it('is labelled with its caption (region name follows day/filter)', () => {
    const { rerender } = render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(screen.getByRole('region')).toHaveAccessibleName("TODAY'S MISSION!")
    rerender(<MissionStrip selectedDay={dowOf()} filteredChild={crew[0]} crew={crew} stats={stats} />)
    expect(screen.getByRole('region')).toHaveAccessibleName("LEO'S JAR!")
  })

  it('is a tall comic panel with a halftone overlay', () => {
    const { container } = render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    const region = screen.getByRole('region')
    expect(region.className).toMatch(/h-28/)
    expect(region.className).toMatch(/sm:h-36/)
    expect(container.querySelector('[data-testid="mission-halftone"]')).not.toBeNull()
  })

  it('punches the strip and double-whooshes when a milestone is crossed', () => {
    const { rerender } = render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    rerender(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={{ ...stats, pct: 30 }} />)
    expect(CBSound.play).toHaveBeenCalledTimes(2)
    expect(CBSound.play).toHaveBeenNthCalledWith(1, 'whoosh')
    expect(CBSound.play).toHaveBeenNthCalledWith(2, 'whoosh')
    expect(screen.getByRole('region')).toHaveAttribute('data-punch', '1')
  })

  it('marks victory still-frame at 100%', () => {
    render(
      <MissionStrip
        selectedDay={dowOf()}
        filteredChild={undefined}
        crew={crew}
        stats={{ earned: 135, goal: 135, pct: 100, lucky: false }}
      />,
    )
    expect(screen.getByRole('region')).toHaveAttribute('data-victory', 'true')
  })
})
