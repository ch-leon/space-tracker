import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { GoalsPage } from './GoalsPage'
import { AppProviders } from '../../contexts/AppProviders'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import type { Child, FamilyGoal } from '../../types'

const CHILD: Child = { id: 'leo', name: 'Leo', avatar: 'data:,', color: '#2b6fd6' }

function seed(goals: FamilyGoal[] = []) {
  localStorage.setItem('st_children', JSON.stringify([CHILD]))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
  localStorage.setItem('st_family_goals', JSON.stringify(goals))
  localStorage.setItem('st_star_spends', JSON.stringify([]))
}

/** Gives the family a spendable balance without replaying task completion. */
function seedEarned(totalStarsEarned: number) {
  localStorage.setItem(
    'st_star_stats',
    JSON.stringify({
      totalStarsEarned,
      completionHistory: {},
      streakAwardedDates: {},
      currentStreak: 0,
      longestStreak: 0,
      bonusByDate: {},
    }),
  )
}

const TRAMPOLINE: FamilyGoal = {
  id: 'g1',
  title: 'Trampoline',
  icon: '🤸',
  cost: 100,
  createdAt: '2026-07-01T00:00:00.000Z',
}

let settingsApi: ReturnType<typeof useAppSettings>
function Harness() {
  settingsApi = useAppSettings()
  return <GoalsPage />
}

const renderPage = () =>
  render(
    <AppProviders>
      <Harness />
    </AppProviders>,
  )

/** First call with no PIN set adopts it, so this works on a fresh install. */
function enterParentMode() {
  act(() => {
    settingsApi.enterParentMode('0000')
  })
}

beforeEach(() => localStorage.clear())

describe('GoalsPage', () => {
  it('invites a grown-up to set a goal when there are none', () => {
    seed()
    renderPage()
    expect(screen.getByText(/ask a grown-up to set a family goal/i)).toBeInTheDocument()
  })

  it('shows the star bank', () => {
    seed()
    renderPage()
    expect(screen.getByText(/star bank/i)).toBeInTheDocument()
  })

  it('lists every open goal', () => {
    seed([
      { id: 'g1', title: 'Trampoline', icon: '🤸', cost: 100, createdAt: '2026-07-01T00:00:00.000Z' },
      { id: 'g2', title: 'Zoo day', icon: '🦁', cost: 150, createdAt: '2026-07-02T00:00:00.000Z' },
    ])
    renderPage()
    expect(screen.getByText('Trampoline')).toBeInTheDocument()
    expect(screen.getByText('Zoo day')).toBeInTheDocument()
  })

  it('shows redeemed goals on the trophy shelf, not among open goals', () => {
    seed([
      {
        id: 'g1',
        title: 'Old trampoline',
        icon: '🤸',
        cost: 100,
        createdAt: '2026-07-01T00:00:00.000Z',
        redeemedAt: '2026-07-10T00:00:00.000Z',
      },
    ])
    renderPage()
    expect(screen.getByText(/trophy shelf/i)).toBeInTheDocument()
    expect(screen.getByText('Old trampoline')).toBeInTheDocument()
    expect(screen.getByText(/ask a grown-up to set a family goal/i)).toBeInTheDocument()
  })

  it('pledging moves stars from the bank into the goal', async () => {
    seed([TRAMPOLINE])
    seedEarned(60)
    renderPage()

    await userEvent.click(screen.getByRole('button', { name: /pledge 25 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))

    expect(screen.getByText('★25 / ★100')).toBeInTheDocument()
    expect(screen.getByText('35')).toBeInTheDocument() // 60 earned − 25 pledged
  })

  it('offers only what the bank can cover', () => {
    seed([TRAMPOLINE])
    seedEarned(7)
    renderPage()

    expect(screen.getByRole('button', { name: /pledge 5 stars/i })).toBeInTheDocument()
    // 10/25/50 all clamp to the 7 available, collapsing to a single +★7.
    expect(screen.getByRole('button', { name: /pledge 7 stars/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /pledge 10 stars/i })).not.toBeInTheDocument()
  })

  it('shows REACHED once the target is met', () => {
    seed([{ ...TRAMPOLINE, cost: 20 }])
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([{ id: 's1', kind: 'PLEDGE', refId: 'g1', childId: 'leo', cost: 20, date: '2026-07-02' }]),
    )
    renderPage()

    expect(screen.getByText(/reached!/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /pledge/i })).not.toBeInTheDocument()
  })

  it('shows each hero’s contribution separately', async () => {
    localStorage.setItem(
      'st_children',
      JSON.stringify([CHILD, { id: 'mia', name: 'Mia', avatar: 'data:,', color: '#ff7eb0' }]),
    )
    localStorage.setItem('st_activities', JSON.stringify([]))
    localStorage.setItem('st_completions', JSON.stringify([]))
    localStorage.setItem('st_family_goals', JSON.stringify([TRAMPOLINE]))
    localStorage.setItem('st_star_spends', JSON.stringify([]))
    seedEarned(60)
    renderPage()

    await userEvent.click(screen.getByRole('button', { name: /pledge 25 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))
    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as mia/i }))

    expect(screen.getByText('★35 / ★100')).toBeInTheDocument()
    expect(screen.getByText('★25')).toBeInTheDocument() // Leo's share
    expect(screen.getByText('★10')).toBeInTheDocument() // Mia's share
  })

  it('pledging to one goal reduces what the other can take', async () => {
    seed([TRAMPOLINE, { id: 'g2', title: 'Zoo day', icon: '🦁', cost: 150, createdAt: '2026-07-02T00:00:00.000Z' }])
    seedEarned(30)
    renderPage()

    // Both start offering ★25; spending 25 on the first leaves only 5 for the second.
    expect(screen.getAllByRole('button', { name: /pledge 25 stars/i })).toHaveLength(2)
    await userEvent.click(screen.getAllByRole('button', { name: /pledge 25 stars/i })[0])
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))

    // 5 stars left, so BOTH goals now offer only +★5 — the shared bank constrains every
    // goal at once, which is the intended tension.
    expect(screen.queryByRole('button', { name: /pledge 25 stars/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /pledge 5 stars/i })).toHaveLength(2)
  })

  it('hides the new-goal button outside parent mode', () => {
    seed()
    renderPage()
    expect(screen.queryByRole('button', { name: /new goal/i })).not.toBeInTheDocument()
  })

  it('a parent can create a goal', async () => {
    seed()
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /new goal/i }))
    await userEvent.type(screen.getByLabelText(/title/i), 'Zoo day')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(screen.getByText('Zoo day')).toBeInTheDocument()
    expect(screen.queryByText(/ask a grown-up to set a family goal/i)).not.toBeInTheDocument()
  })

  it('a parent can create a second goal alongside the first', async () => {
    seed([TRAMPOLINE])
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /new goal/i }))
    await userEvent.type(screen.getByLabelText(/title/i), 'Zoo day')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(screen.getByText('Trampoline')).toBeInTheDocument()
    expect(screen.getByText('Zoo day')).toBeInTheDocument()
  })

  const REACHED_GOAL: FamilyGoal = { ...TRAMPOLINE, cost: 20 }
  const REACHED_PLEDGE = [{ id: 's1', kind: 'PLEDGE', refId: 'g1', childId: 'leo', cost: 20, date: '2026-07-02' }]

  it('hides the redeem control outside parent mode', () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    expect(screen.getByText(/reached!/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /we did it/i })).not.toBeInTheDocument()
  })

  it('hides the edit and delete controls outside parent mode', () => {
    seed([TRAMPOLINE])
    renderPage()
    expect(screen.queryByRole('button', { name: /edit goal/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /delete goal/i })).not.toBeInTheDocument()
  })

  it('redeeming needs a second confirming tap', async () => {
    // Redeem is unrecoverable — a mis-tap must not archive the goal and burn the stars.
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /^we did it/i }))

    expect(screen.getByText(/can't be undone/i)).toBeInTheDocument()
    expect(screen.queryByText(/trophy shelf/i)).not.toBeInTheDocument()
    expect(screen.getByText('Trampoline')).toBeInTheDocument()
  })

  it('redeeming can be backed out of', async () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /^we did it/i }))
    await userEvent.click(screen.getByRole('button', { name: /not yet/i }))

    expect(screen.queryByText(/trophy shelf/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^we did it/i })).toBeInTheDocument()
  })

  it('a parent redeeming a reached goal moves it to the trophy shelf', async () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /^we did it/i }))
    await userEvent.click(screen.getByRole('button', { name: /yes, we did it/i }))

    expect(screen.getByText(/trophy shelf/i)).toBeInTheDocument()
    expect(screen.getByText(/ask a grown-up to set a family goal/i)).toBeInTheDocument()
  })

  it('never offers refund-everything and burn-everything at the same time', async () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /delete goal/i }))
    expect(screen.getByRole('button', { name: /yes, delete/i })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /^we did it/i }))
    expect(screen.queryByRole('button', { name: /yes, delete/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /yes, we did it/i })).toBeInTheDocument()
  })

  it('redeeming does not refund the pledged stars', async () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    seedEarned(100)
    renderPage()
    enterParentMode()

    expect(screen.getByText('80')).toBeInTheDocument() // 100 earned − 20 pledged
    await userEvent.click(screen.getByRole('button', { name: /^we did it/i }))
    await userEvent.click(screen.getByRole('button', { name: /yes, we did it/i }))
    expect(screen.getByText('80')).toBeInTheDocument() // the reward was delivered; still spent
  })

  it('a parent deleting a goal refunds its pledges', async () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    seedEarned(100)
    renderPage()
    enterParentMode()

    expect(screen.getByText('80')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /delete goal/i }))
    await userEvent.click(screen.getByRole('button', { name: /yes, delete/i }))

    expect(screen.getByText('100')).toBeInTheDocument()
    expect(screen.queryByText('Trampoline')).not.toBeInTheDocument()
  })

  it('deleting can be backed out of', async () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /delete goal/i }))
    await userEvent.click(screen.getByRole('button', { name: /keep it/i }))

    expect(screen.getByText('Trampoline')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /yes, delete/i })).not.toBeInTheDocument()
  })

  it('a redeemed goal offers no delete control', () => {
    seed([{ ...REACHED_GOAL, redeemedAt: '2026-07-10T00:00:00.000Z' }])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    enterParentMode()
    expect(screen.queryByRole('button', { name: /delete goal/i })).not.toBeInTheDocument()
  })

  it('cannot overdraw the bank by arming two goals before committing either', async () => {
    // Regression: each panel owns its own armed state, so arming +★25 on both with only
    // ★30 in the bank used to commit ★50 — availableStars floors at 0, so the overdraft
    // was silently absorbed and the missing stars conjured into goal progress.
    seed([TRAMPOLINE, { id: 'g2', title: 'Zoo day', icon: '🦁', cost: 150, createdAt: '2026-07-02T00:00:00.000Z' }])
    seedEarned(30)
    renderPage()

    const arms = screen.getAllByRole('button', { name: /pledge 25 stars/i })
    await userEvent.click(arms[0])
    await userEvent.click(arms[1])
    for (const face of screen.getAllByRole('button', { name: /as leo/i })) {
      await userEvent.click(face)
    }

    const spends = JSON.parse(localStorage.getItem('st_star_spends') ?? '[]')
    const pledged = spends
      .filter((s: { kind: string }) => s.kind === 'PLEDGE')
      .reduce((total: number, s: { cost: number }) => total + s.cost, 0)
    expect(pledged).toBeLessThanOrEqual(30)
  })

  it('a parent can edit an existing goal in place', async () => {
    seed([TRAMPOLINE])
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /edit goal/i }))
    await userEvent.clear(screen.getByLabelText(/star cost/i))
    await userEvent.type(screen.getByLabelText(/star cost/i), '250')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    // Upserted, not duplicated.
    expect(screen.getAllByText('Trampoline')).toHaveLength(1)
    expect(screen.getByText('★0 / ★250')).toBeInTheDocument()
  })

  it('keeps a departed hero’s pledge visible as a neutral dot', () => {
    seed([TRAMPOLINE])
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([
        { id: 's1', kind: 'PLEDGE', refId: 'g1', childId: 'leo', cost: 15, date: '2026-07-02' },
        { id: 's2', kind: 'PLEDGE', refId: 'g1', childId: 'gone', cost: 20, date: '2026-07-02' },
      ]),
    )
    renderPage()

    // The total counts both, so the dots must account for both or they disagree.
    expect(screen.getByText('★35 / ★100')).toBeInTheDocument()
    expect(screen.getByText('★15')).toBeInTheDocument()
    expect(screen.getByText('★20')).toBeInTheDocument()
  })

  it('shows shop redemptions in history', () => {
    seed()
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([{ id: 's1', kind: 'PURCHASE', refId: 'movie', cost: 60, date: '2026-07-01' }]),
    )
    renderPage()
    expect(screen.getByText(/redeemed so far/i)).toBeInTheDocument()
    expect(screen.getByText('Movie night pick')).toBeInTheDocument()
  })

  it('keeps pledges out of the purchase history', () => {
    seed([TRAMPOLINE])
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([
        { id: 's1', kind: 'PURCHASE', refId: 'movie', cost: 60, date: '2026-07-01' },
        { id: 's2', kind: 'PLEDGE', refId: 'g1', childId: 'leo', cost: 25, date: '2026-07-02' },
        { id: 's3', kind: 'CARE', refId: 'feed', cost: 2, date: '2026-07-02' },
      ]),
    )
    renderPage()
    // History is the shop log: only the 60 purchase, not the pledge or the creature care.
    expect(screen.getByText(/★60 spent on rewards/i)).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })
})
