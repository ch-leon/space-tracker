// src/features/read/SoundsPage.test.tsx
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SoundsPage } from './SoundsPage'
import { playClip } from '../../lib/clips'

vi.mock('../../lib/clips', () => ({
  CLIP_BASE: '/sounds/phonics',
  playClip: vi.fn(async () => {}),
  unlockAudio: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(playClip).mockClear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => ({ k: { id: 'k', letter: 'c', exampleWord: 'cat', source: 'ai', voice: 'coral' } }),
    })),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SoundsPage', () => {
  it('lists all 26 letters and shows where a clip came from', async () => {
    render(<SoundsPage />)
    expect(screen.getAllByRole('button', { name: /^Play / })).toHaveLength(26)
    // c and k share the /k/ clip, so both rows show its manifest entry.
    await waitFor(() => expect(screen.getAllByText(/cat · ai · coral/)).toHaveLength(2))
  })

  it("plays a letter's phoneme clip", async () => {
    const user = userEvent.setup()
    render(<SoundsPage />)
    await user.click(screen.getByRole('button', { name: 'Play x' }))
    expect(playClip).toHaveBeenCalledWith('ks')
  })

  it('says so when there are no clips yet', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })))
    render(<SoundsPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/No clips yet/)
  })
})
