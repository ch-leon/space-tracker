// src/lib/cafe/ingredients.test.ts
import { describe, expect, it } from 'vitest'
import { MC, MC_BLOCKS } from '../../design-system/tokens'
import { INGREDIENTS, getIngredient, STACK_ORDER } from './ingredients'

describe('ingredients', () => {
  it('has 11 ingredients with bun-bottom first, bun-top last among layers and chips (a side) last', () => {
    expect(INGREDIENTS).toHaveLength(11)
    expect(INGREDIENTS[0].id).toBe('bun-bottom')
    const layers = INGREDIENTS.filter((i) => i.id !== 'chips')
    expect(layers[layers.length - 1].id).toBe('bun-top')
    expect(INGREDIENTS[INGREDIENTS.length - 1].id).toBe('chips')
  })

  it('every ingredient has an MC colour key, not a hex', () => {
    const keys = [...Object.keys(MC), ...Object.keys(MC_BLOCKS)]
    for (const ing of INGREDIENTS) expect(keys).toContain(ing.color)
  })

  it('getIngredient throws on an unknown id', () => {
    expect(() => getIngredient('sock' as never)).toThrow(/Unknown ingredient/)
  })

  it('STACK_ORDER puts chips after the top bun so it sits beside, not inside', () => {
    expect(STACK_ORDER.get('chips')!).toBeGreaterThan(STACK_ORDER.get('bun-top')!)
  })

  it('cookable ingredients name their station', () => {
    expect(getIngredient('patty').station).toBe('grill')
    expect(getIngredient('bun-top').station).toBe('toaster')
    expect(getIngredient('bun-bottom').station).toBe('toaster')
    expect(getIngredient('chips').station).toBe('fryer')
    expect(getIngredient('cheese').station).toBeUndefined()
  })
})
