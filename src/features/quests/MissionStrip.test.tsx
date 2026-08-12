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

  it('is labelled as the progress region', () => {
    render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(screen.getByLabelText("Today's progress")).toBeInTheDocument()
  })
})
