// src/features/cafe/CafePage.test.tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { CafePage } from './CafePage'
import { AppProviders } from '../../contexts/AppProviders'
import { useFamily } from '../../contexts/FamilyContext'
import type { Child } from '../../types'

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const CHILD_B: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }

function seed(children: Child[] = [CHILD_A, CHILD_B]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

function renderPage() {
  return render(
    <AppProviders>
      <CafePage />
    </AppProviders>,
  )
}

beforeEach(() => {
  localStorage.clear()
})

describe('CafePage', () => {
  it('shows the crew picker with the first child selected', () => {
    seed()
    renderPage()
    expect(screen.getByRole('group', { name: /player/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ava' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Bo' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('home shows three mode cards; only Match is open for a fresh child', () => {
    seed()
    renderPage()
    expect(screen.getByRole('button', { name: /match mode/i })).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: /recipe mode, locked/i })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: /checkout mode, locked/i })).toHaveAttribute('aria-disabled', 'true')
  })

  it('unlocks are per child', () => {
    localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidB: ['recipe'] }))
    seed()
    renderPage()
    expect(screen.getByRole('button', { name: /recipe mode, locked/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Bo' }))
    expect(screen.getByRole('button', { name: /recipe mode\./i })).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('tapping a locked card does nothing', () => {
    seed()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /recipe mode, locked/i }))
    expect(screen.getByRole('button', { name: /match mode/i })).toBeInTheDocument() // still on home
  })

  it('falls back to the first child when the selected one is removed', () => {
    function RemoveBo() {
      const { removeChild } = useFamily()
      return (
        <button type="button" onClick={() => removeChild('kidB')}>
          remove Bo
        </button>
      )
    }
    seed()
    render(
      <AppProviders>
        <RemoveBo />
        <CafePage />
      </AppProviders>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Bo' }))
    expect(screen.getByRole('button', { name: 'Bo' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'remove Bo' }))
    expect(screen.queryByRole('button', { name: 'Bo' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ava' })).toHaveAttribute('aria-pressed', 'true')
  })
})
