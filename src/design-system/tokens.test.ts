import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CB, CB_BORDER, CB_SHADOW, MC, MC_BORDER, MC_SHADOW } from './tokens'
import { cbPanel } from './cbPanel'

// The CB palette is deliberately mirrored in two places: tokens.ts (JS/SVG consumers)
// and @theme in global.css (Tailwind utilities). These tests fail loudly if they drift.
// (Vitest runs from the repo root, so resolve from cwd.)
const css = readFileSync(resolve(process.cwd(), 'src/styles/global.css'), 'utf8')

const camelToKebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)

describe('CB token / @theme sync', () => {
  for (const [key, value] of Object.entries(CB)) {
    it(`--color-cb-${camelToKebab(key)} matches CB.${key}`, () => {
      const varName = `--color-cb-${camelToKebab(key)}`
      const match = css.match(new RegExp(`${varName}:\\s*(#[0-9a-fA-F]{3,8})`))
      expect(match, `${varName} missing from global.css @theme`).not.toBeNull()
      expect(match![1].toLowerCase()).toBe(value.toLowerCase())
    })
  }

  it('every @theme --color-cb-* token has a matching CB key', () => {
    const cssVars = [...css.matchAll(/--color-cb-([a-z-]+):/g)].map((m) => m[1])
    const tokenVars = Object.keys(CB).map(camelToKebab)
    for (const v of cssVars) expect(tokenVars).toContain(v)
  })
})

describe('Legacy CB constants (not the app skin)', () => {
  it('CB_BORDER is a 3.5px solid ink border', () => {
    expect(CB_BORDER).toBe(`3.5px solid ${CB.ink}`)
  })

  it('CB_SHADOW is a hard, non-blurred offset shadow (no blur/spread)', () => {
    expect(CB_SHADOW).toBe(`5px 5px 0 0 ${CB.ink}`)
  })

  it('cbPanel() applies the border + hard shadow + paper surface', () => {
    const style = cbPanel()
    expect(style.border).toBe(CB_BORDER)
    expect(style.boxShadow).toBe(CB_SHADOW)
    expect(style.background).toBe(CB.paperHi)
    expect(style.position).toBe('relative')
  })

  it('cbPanel() merges extra style overrides', () => {
    expect(cbPanel({ padding: 16 }).padding).toBe(16)
  })
})

describe('App skin', () => {
  it('uses Press Start 2P for display and Nunito for body', () => {
    expect(css).toMatch(/--font-display:\s*'Press Start 2P'/)
    expect(css).toMatch(/--font-body:\s*'Nunito'/)
    expect(css).not.toMatch(/Bangers/)
    expect(css).not.toMatch(/Comic Neue/)
  })

  it('paints the page with MC paper and ink', () => {
    expect(css).toMatch(/background:\s*var\(--color-mc-paper\)/)
    expect(css).toMatch(/color:\s*var\(--color-mc-ink\)/)
  })
})

describe('MC soft chrome tokens', () => {
  it('MC_BORDER is a soft 2px ink border', () => {
    expect(MC_BORDER).toBe(`2px solid ${MC.ink}`)
  })

  it('MC_SHADOW is a soft drop shadow (no hard offset stamp)', () => {
    expect(MC_SHADOW).toMatch(/rgba/)
    expect(MC_SHADOW).not.toMatch(/^5px 5px 0 0/)
  })

  for (const [key, value] of Object.entries(MC)) {
    it(`--color-mc-${camelToKebab(key)} matches MC.${key}`, () => {
      const varName = `--color-mc-${camelToKebab(key)}`
      const match = css.match(new RegExp(`${varName}:\\s*(#[0-9a-fA-F]{3,8})`))
      expect(match, `${varName} missing from global.css @theme`).not.toBeNull()
      expect(match![1].toLowerCase()).toBe(value.toLowerCase())
    })
  }
})
