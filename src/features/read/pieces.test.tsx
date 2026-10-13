// src/features/read/pieces.test.tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Sign } from './Sign'
import { ChoiceCard } from './ChoiceCard'
import { Companion } from './Companion'
import { speciesFor } from '../creature/species'
import { SENTENCES } from '../../lib/read/content/sentences'
import type { PictureChoice, ReadRequest } from '../../lib/read/pick'

const noop = () => {}
const pictures: PictureChoice[] = [
  { kind: 'picture', word: 'pig', emoji: '🐷' },
  { kind: 'picture', word: 'dog', emoji: '🐶' },
  { kind: 'picture', word: 'cat', emoji: '🐱' },
]

describe('Sign', () => {
  it('letter stage: shows the letter and replays the sound on touch', () => {
    const onReplay = vi.fn()
    const request: ReadRequest = { stage: 'sounds', itemId: 'letter-s', letter: 's', phoneme: 's', choices: pictures, answer: 0 }
    render(<Sign request={request} lit={[]} onLetter={noop} onWord={noop} onReplay={onReplay} />)
    expect(screen.getByLabelText('letter s')).toHaveTextContent('s')
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Hear the sound again' }))
    expect(onReplay).toHaveBeenCalled()
  })

  it('blending: every letter is its own touch target, and hints light them', () => {
    const onLetter = vi.fn()
    const request: ReadRequest = { stage: 'words', itemId: 'word-pig', word: { text: 'pig', emoji: '🐷' }, choices: pictures, answer: 0 }
    render(<Sign request={request} lit={[1]} onLetter={onLetter} onWord={noop} onReplay={noop} />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'letter g' }))
    expect(onLetter).toHaveBeenCalledWith(2)
    expect(screen.getByRole('button', { name: 'letter i' })).toHaveAttribute('data-lit', 'true')
    expect(screen.getByRole('button', { name: 'letter p' })).not.toHaveAttribute('data-lit')
  })

  it('sentences: every word is touchable, "next to" included', () => {
    const onWord = vi.fn()
    const sentence = SENTENCES.find((s) => s.relation === 'next to')!
    const request: ReadRequest = { stage: 'sentences', itemId: `sentence-${sentence.id}`, sentence, choices: [], answer: 0 }
    render(<Sign request={request} lit={[]} onLetter={noop} onWord={onWord} onReplay={noop} />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'word next' }))
    expect(onWord).toHaveBeenCalledWith(3)
  })
})

interface TouchTarget {
  name: string
  request: ReadRequest
  /** The control's accessible name. */
  control: string
  fires: 'onLetter' | 'onWord' | 'onReplay'
  /** What that handler is called with. */
  args: unknown[]
}

const soundRequest: ReadRequest = { stage: 'sounds', itemId: 'letter-s', letter: 's', phoneme: 's', choices: pictures, answer: 0 }
const wordRequest: ReadRequest = { stage: 'words', itemId: 'word-pig', word: { text: 'pig', emoji: '🐷' }, choices: pictures, answer: 0 }
const nextToSentence = SENTENCES.find((s) => s.relation === 'next to')!
const sentenceRequest: ReadRequest = { stage: 'sentences', itemId: `sentence-${nextToSentence.id}`, sentence: nextToSentence, choices: [], answer: 0 }

/** Every touch target on the sign. Touch fires on pointer-down; keyboard and screen readers fire only `click`, with detail 0. */
const TOUCH_TARGETS: TouchTarget[] = [
  { name: 'the big letter', request: soundRequest, control: 'letter s', fires: 'onReplay', args: [] },
  { name: 'the speaker button', request: soundRequest, control: 'Hear the sound again', fires: 'onReplay', args: [] },
  { name: 'a letter to blend', request: wordRequest, control: 'letter g', fires: 'onLetter', args: [2] },
  { name: 'a word in a sentence', request: sentenceRequest, control: 'word next', fires: 'onWord', args: [3] },
]

function renderSign(request: ReadRequest) {
  const handlers = { onLetter: vi.fn(), onWord: vi.fn(), onReplay: vi.fn() }
  render(<Sign request={request} lit={[]} {...handlers} />)
  return handlers
}

describe.each(TOUCH_TARGETS)('Sign touch target: $name', ({ request, control, fires, args }) => {
  it('fires on pointer-down, and the click that ends the same tap does not fire it again', () => {
    const handlers = renderSign(request)
    const target = screen.getByRole('button', { name: control })
    fireEvent.pointerDown(target)
    expect(handlers[fires]).toHaveBeenCalledTimes(1)
    expect(handlers[fires]).toHaveBeenCalledWith(...args)
    fireEvent.click(target, { detail: 1 })
    expect(handlers[fires]).toHaveBeenCalledTimes(1)
  })

  it('fires once for a keyboard or screen-reader click, which has no pointer-down', () => {
    const handlers = renderSign(request)
    fireEvent.click(screen.getByRole('button', { name: control }), { detail: 0 })
    expect(handlers[fires]).toHaveBeenCalledTimes(1)
    expect(handlers[fires]).toHaveBeenCalledWith(...args)
  })
})

describe('ChoiceCard', () => {
  it('is named by its word and taps through', () => {
    const onTap = vi.fn()
    render(<ChoiceCard choice={pictures[0]} state="idle" onTap={onTap} />)
    fireEvent.click(screen.getByRole('button', { name: 'pig' }))
    expect(onTap).toHaveBeenCalled()
  })

  it('cannot be tapped once greyed out', () => {
    render(<ChoiceCard choice={pictures[0]} state="disabled" onTap={noop} />)
    expect(screen.getByRole('button', { name: 'pig' })).toBeDisabled()
  })

  it('draws a scene from two emoji', () => {
    render(<ChoiceCard choice={{ kind: 'scene', animal: 'cat', relation: 'in', thing: 'box' }} state="idle" onTap={noop} />)
    const card = screen.getByRole('button', { name: 'cat in box' })
    expect(card).toHaveTextContent('🐱')
    expect(card).toHaveTextContent('📦')
  })

  it.each(['idle', 'gobbled', 'spat', 'disabled'] as const)('%s: shows its state, and only disabled blocks taps', (state) => {
    const onTap = vi.fn()
    render(<ChoiceCard choice={pictures[0]} state={state} onTap={onTap} />)
    const card = screen.getByRole('button', { name: 'pig' })
    expect(card).toHaveAttribute('data-state', state)
    expect(card).toHaveProperty('disabled', state === 'disabled')
    fireEvent.click(card)
    expect(onTap).toHaveBeenCalledTimes(state === 'disabled' ? 0 : 1)
  })
})

describe('Companion', () => {
  it("shows the child's companion by name", () => {
    render(<Companion species={speciesFor('gearwolf')} name="Bolt" mood="eat" chompKey={1} />)
    expect(screen.getByRole('img', { name: 'Bolt the Gearwolf' })).toBeInTheDocument()
  })

  it('is named for its species alone when the child has no creature name', () => {
    render(<Companion species={speciesFor('gearwolf')} mood="idle" chompKey={0} />)
    expect(screen.getByRole('img', { name: 'Gearwolf' })).toBeInTheDocument()
  })

  it('falls back to the idle sheet while its eat clip is unpainted (Gearwolf)', () => {
    const { container } = render(<Companion species={speciesFor('gearwolf')} name="Bolt" mood="eat" chompKey={1} />)
    expect(container.querySelector('img')?.getAttribute('src')).toMatch(/\/gearwolf\/idle\.png$/)
  })

  it('plays the eat sheet when the species has painted one', () => {
    const { container } = render(<Companion species={speciesFor('ember')} name="Blaze" mood="eat" chompKey={1} />)
    expect(container.querySelector('img')?.getAttribute('src')).toMatch(/\/ember\/eat\.png$/)
  })

  it('squashes the sprite alone, from its feet, never the full-width row', () => {
    const { container } = render(<Companion species={speciesFor('gearwolf')} name="Bolt" mood="eat" chompKey={1} />)
    const row = container.firstElementChild as HTMLElement
    const squash = screen.getByRole('img', { name: 'Bolt the Gearwolf' }).parentElement as HTMLElement
    expect(squash).not.toBe(row)
    expect(row.style.animation).toBe('')
    expect(squash.style.animation).toContain('read-chomp')
    expect(squash.style.transformOrigin).toBe('50% 100%')
  })

  it('stands still until the first right answer, then replays the squash on every right answer', () => {
    const species = speciesFor('gearwolf')
    const squashEl = () => screen.getByRole('img', { name: 'Bolt the Gearwolf' }).parentElement as HTMLElement
    const { container, rerender } = render(<Companion species={species} name="Bolt" mood="idle" chompKey={0} />)
    const row = container.firstElementChild
    expect(squashEl().style.animation).toBe('')
    const first = squashEl()
    rerender(<Companion species={species} name="Bolt" mood="eat" chompKey={1} />)
    const second = squashEl()
    rerender(<Companion species={species} name="Bolt" mood="eat" chompKey={2} />)
    expect(second.style.animation).toContain('read-chomp')
    expect(squashEl()).not.toBe(second) // a fresh element restarts the CSS animation
    expect(second).not.toBe(first)
    expect(container.firstElementChild).toBe(row) // the row itself is never remounted
  })
})
