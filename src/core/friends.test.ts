import { describe, expect, it } from 'vitest'
import { PALETTE, friendColor } from './friends'

describe('friendColor', () => {
  it('is stable for the same id and always comes from the palette', () => {
    expect(PALETTE).toHaveLength(8)
    for (const id of ['a', 'dana', crypto.randomUUID(), '', 'דנה']) {
      expect(friendColor(id)).toBe(friendColor(id))
      expect(PALETTE).toContain(friendColor(id))
    }
  })

  it('spreads different ids over several colours', () => {
    const used = new Set(Array.from({ length: 40 }, (_, i) => friendColor('friend-' + i)))
    expect(used.size).toBeGreaterThanOrEqual(5)
  })
})
