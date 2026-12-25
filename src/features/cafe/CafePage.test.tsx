import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders } from '../../contexts/AppProviders'
import { LAYERS, FOODS } from '../../lib/cafe/menu'
import { seededRng } from '../../lib/read/seededRng'
import type { Child } from '../../types'
import { CafePage } from './CafePage'
import type { CafeView } from './view'

vi.mock('../../lib/audio', () => ({ CBSound: { enabled: true, play: vi.fn() } }))

const AVA: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const BO: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }

/** Stands in for the 3D room, which needs a graphics card. Everyone walks, eats and flies instantly. */
function fakeView() {
  let chefBlocked = false
  const view = {
    thumbs: {},
    // The room shows a pinned button once it knows where to put it.
    pin: vi.fn((_key: string, el: HTMLElement | null) => {
      if (el) el.style.visibility = 'visible'
    }),
    tapFloor: vi.fn(),
    tickle: vi.fn(),
    setChef: vi.fn(),
    setDecor: vi.fn(),
    showGift: vi.fn(),
    openGift: vi.fn(async () => {}),
    dispose: vi.fn(),
    arrive: vi.fn(async () => {}),
    leave: vi.fn(async () => {}),
    chefToStation: vi.fn(async () => !chefBlocked),
    chefToSeat: vi.fn(async () => !chefBlocked),
    chefHold: vi.fn(),
    putOnTable: vi.fn(),
    eat: vi.fn(async () => {}),
    react: vi.fn(),
    cook: vi.fn(),
    openBench: vi.fn(),
    stack: vi.fn(),
    closeBench: vi.fn(),
    party: vi.fn(),
    reset: vi.fn(),
    wait: vi.fn(async () => {}),
  } satisfies CafeView
  return { view, block: (on: boolean) => (chefBlocked = on) }
}

const label = (el: Element) => el.getAttribute('aria-label') ?? ''

async function tap(name: string | RegExp) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
    // Let the whole chain of walks, cooking and eating settle.
    await new Promise((r) => setTimeout(r, 0))
  })
}

async function openCafe(view: CafeView, seed = 5) {
  const makeView = async () => view
  const random = seededRng(seed)
  const page = render(
    <AppProviders>
      <MemoryRouter initialEntries={['/cafe']}>
        <Routes>
          <Route path="/cafe" element={<CafePage makeView={makeView} random={random} />} />
          <Route path="/quests" element={<p>quests page</p>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  )
  await screen.findByRole('group', { name: 'Player' })
  return page
}

function waiting(): HTMLElement | undefined {
  return screen.queryAllByRole('button', { name: /wants .*please!/ })[0]
}

/** Serve customers the way a child would, reading only what the screen offers. */
async function serveOne() {
  const customer = waiting()
  if (!customer) throw new Error('Nobody is waiting')
  const [, animal, wants] = /^(\w+) wants (.*), please!$/.exec(label(customer)) ?? []
  const food = FOODS.find((f) => wants.startsWith(f.spoken))
  if (!food) throw new Error(`Cannot read "${label(customer)}"`)
  await tap(food.kind === 'cook' ? new RegExp(`^${food.word}`) : food.word)
  if (food.kind === 'bench') {
    const card = label(screen.getByRole('img', { name: /^Burger picture/ }))
    for (const word of card.split(': ')[1].split(', ')) await tap(word)
  }
  await tap(new RegExp(`^${animal} wants`))
  const pay = screen.queryByRole('button', { name: /wants to pay/ })
  if (!pay) return
  await tap(/wants to pay/)
  const till = screen.getByRole('group', { name: /^Count out/ })
  for (let left = Number(label(till).split(' ').at(-1)); left > 0; left--) await tap('Coin worth 1')
}

async function playShift() {
  for (let i = 0; i < 20 && !screen.queryByRole('button', { name: /present|Play again/ }); i++) await serveOne()
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('st_children', JSON.stringify([AVA, BO]))
  localStorage.setItem('st_activities', '[]')
  localStorage.setItem('st_completions', '[]')
})
afterEach(() => vi.restoreAllMocks())

describe('CafePage', () => {
  it('opens with the first child, only the first level open, and a way out', async () => {
    await openCafe(fakeView().view)
    expect(screen.getByRole('button', { name: 'Ava' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Serve the food' })).toHaveAttribute('aria-disabled', 'false')
    expect(screen.getByRole('button', { name: /Build the burgers, locked/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Count the coins, locked/ })).toBeInTheDocument()
    await tap(/Build the burgers/)
    expect(screen.queryByRole('button', { name: 'Stop playing' })).not.toBeInTheDocument()
    await tap('Leave the cafe')
    expect(screen.getByText('quests page')).toBeInTheDocument()
  })

  it('plays a whole shift: five customers fed, a party, a present that stays, and the next level', async () => {
    const { view } = fakeView()
    const page = await openCafe(view)
    await tap('Serve the food')
    await playShift()
    expect(view.party).toHaveBeenCalledTimes(1)
    expect(view.eat).toHaveBeenCalledTimes(5)
    await tap('Open the present')
    expect(view.openGift).toHaveBeenCalledWith(0)
    await tap('Back to the start')
    expect(screen.getByRole('button', { name: 'Build the burgers' })).toBeInTheDocument()
    expect(localStorage.getItem('st_bonus')).toBeNull()

    // A new visit remembers Ava's cafe. Bo's is still his own.
    page.unmount()
    const next = fakeView().view
    await openCafe(next)
    expect(next.setDecor).toHaveBeenLastCalledWith(1)
    await tap('Bo')
    expect(next.setDecor).toHaveBeenLastCalledWith(0)
    expect(screen.getByRole('button', { name: /Build the burgers, locked/ })).toBeInTheDocument()
  })

  it.each([
    ['Build the burgers', ['recipe']],
    ['Count the coins', ['recipe', 'checkout']],
  ])('%s can be played through', async (level, open) => {
    localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidA: open }))
    for (const seed of [1, 2, 3]) {
      const { view } = fakeView()
      const page = await openCafe(view, seed)
      await tap(level)
      await playShift()
      expect(view.party).toHaveBeenCalledTimes(1)
      page.unmount()
    }
  })

  it('a wrong plate is a gentle no: nothing is lost and the right one still works', async () => {
    const { view } = fakeView()
    await openCafe(view)
    await tap('Serve the food')
    const wants = label(waiting() as HTMLElement)
    const wrong = FOODS.find((f) => f.kind === 'shelf' && !wants.includes(f.spoken))
    await tap(wrong?.word ?? '')
    await tap(wants)
    expect(view.react).toHaveBeenLastCalledWith(expect.any(Number), 'no')
    expect(view.eat).not.toHaveBeenCalled()
    await serveOne()
    expect(view.eat).toHaveBeenCalledTimes(1)
  })

  it('does nothing at the old stop when the chef is sent somewhere else first', async () => {
    const { view, block } = fakeView()
    await openCafe(view)
    await tap('Serve the food')
    block(true)
    view.chefHold.mockClear()
    await tap('juice')
    expect(view.chefHold).not.toHaveBeenCalled()
  })

  it('Recipe burgers take layers only in the order shown', async () => {
    localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidA: ['recipe'] }))
    const { view } = fakeView()
    await openCafe(view)
    await tap('Build the burgers')
    await tap('burger')
    await tap('top')
    expect(view.stack).not.toHaveBeenCalled()
    await tap('bun')
    expect(view.stack).toHaveBeenCalledWith(['bun-bottom'], 'bun-bottom')
    expect(LAYERS.every((l) => screen.getByRole('button', { name: l.word }))).toBe(true)
  })

  it('too many coins sweeps the pile and offers a way, never a fail', async () => {
    localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidA: ['recipe', 'checkout'] }))
    const { view } = fakeView()
    await openCafe(view)
    await tap('Count the coins')
    const animal = label(waiting() as HTMLElement).split(' ')[0]
    const food = FOODS.find((f) => label(waiting() as HTMLElement).includes(f.spoken))
    await tap(new RegExp(`^${food?.word}`))
    await tap(new RegExp(`^${animal} wants`))
    await tap(/wants to pay/)
    const till = screen.getByRole('group', { name: /^Count out/ })
    const price = Number(label(till).split(' ').at(-1))
    for (let i = 1; i < price; i++) await tap('Coin worth 1')
    await tap('Coin worth 2')
    expect(within(till).getByRole('img', { name: `0 of ${price}` })).toBeInTheDocument()
    await tap('Show me a way')
    expect(view.leave).not.toHaveBeenCalled()
  })

  it('points at what to tap when a child stops', async () => {
    const { view } = fakeView()
    await openCafe(view)
    await tap('Serve the food')
    expect(screen.queryByTestId('hint')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('hint')).toBeInTheDocument(), { timeout: 8000 })
    const food = FOODS.find((f) => label(waiting() as HTMLElement).includes(f.spoken))
    expect(label(screen.getByTestId('hint').closest('button') as HTMLElement)).toBe(food?.word)
  })

  it('remembers each child’s chef', async () => {
    const { view } = fakeView()
    await openCafe(view)
    await tap('Chef 3')
    expect(view.setChef).toHaveBeenLastCalledWith('chef-robot')
    expect(JSON.parse(localStorage.getItem('st_cafe_chefs') ?? '{}')).toEqual({ kidA: 'chef-robot' })
  })

  it('says so, with a way out, when the room cannot be drawn', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = () => Promise.reject(new Error('no WebGL'))
    render(
      <AppProviders>
        <MemoryRouter>
          <CafePage makeView={broken} />
        </MemoryRouter>
      </AppProviders>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('could not open')
    expect(screen.getByRole('button', { name: 'Leave the cafe' })).toBeInTheDocument()
  })
})
