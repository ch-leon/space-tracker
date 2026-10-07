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
})

describe('Companion', () => {
  it("shows the child's companion by name", () => {
    render(<Companion species={speciesFor('gearwolf')} name="Bolt" mood="eat" chompKey={1} />)
    expect(screen.getByRole('img', { name: 'Bolt the Gearwolf' })).toBeInTheDocument()
  })
})
