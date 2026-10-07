// src/features/family-hq/ReadingLevels.test.tsx
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { ReadingLevels } from './ReadingLevels'
import { AppProviders } from '../../contexts/AppProviders'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { WORDS } from '../../lib/read/content/words'
import type { Child } from '../../types'

const AVA: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const BO: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }

let settingsApi: ReturnType<typeof useAppSettings>
function Harness() {
  settingsApi = useAppSettings()
  return <ReadingLevels />
}

function renderLevels() {
  localStorage.setItem('st_children', JSON.stringify([AVA, BO]))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
  return render(
    <AppProviders>
      <Harness />
    </AppProviders>,
  )
}

function enterParentMode() {
  act(() => {
    settingsApi.enterParentMode('1234')
  })
}

const stored = () => JSON.parse(localStorage.getItem('st_read_progress')!)

beforeEach(() => {
  localStorage.clear()
})

describe('ReadingLevels', () => {
  it("shows each child's level and progress; changing it needs parent mode", () => {
    localStorage.setItem(
      'st_read_progress',
      JSON.stringify({ kidA: { stage: 'words', unlocked: 1, firstTry: { 'word-cat': ['a', 'b', 'c'] } } }),
    )
    renderLevels()
    expect(screen.getByRole('button', { name: 'Ava: Words' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(`knows 1 of ${WORDS.length} words`)).toBeInTheDocument()
    expect(screen.getByText('knows 0 of 26 sounds')).toBeInTheDocument() // Bo is new: letter sounds
    expect(screen.getByRole('button', { name: 'Bo: Sentences' })).toBeDisabled()
  })

  it('a parent can move a child to another level (persisted)', async () => {
    const user = userEvent.setup()
    renderLevels()
    enterParentMode()
    await user.click(screen.getByRole('button', { name: 'Bo: Sentences' }))
    expect(screen.getByRole('button', { name: 'Bo: Sentences' })).toHaveAttribute('aria-pressed', 'true')
    expect(stored().kidB).toMatchObject({ stage: 'sentences', unlocked: 1 })
  })

  it('copes with corrupt saved progress', () => {
    localStorage.setItem('st_read_progress', JSON.stringify({ kidA: { stage: 'digraphs', firstTry: 'oops' }, kidB: 42 }))
    renderLevels()
    expect(screen.getByRole('button', { name: 'Ava: Letters' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByText('knows 0 of 26 sounds')).toHaveLength(2)
  })

  it("tapping a child's current level keeps their unlocks", async () => {
    localStorage.setItem('st_read_progress', JSON.stringify({ kidA: { stage: 'words', unlocked: 3, firstTry: {} } }))
    const user = userEvent.setup()
    renderLevels()
    enterParentMode()
    expect(screen.getByRole('button', { name: 'Ava: Words' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Ava: Words' }))
    expect(stored().kidA.unlocked).toBe(3)
  })
})
