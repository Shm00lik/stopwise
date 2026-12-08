// The optimizer must be exactly optimal: check it against a plain "try every order" reference on many random cities.
import { describe, expect, it } from 'vitest'
import { bestOrder, MAX_PICKUPS } from './optimize'

/** Deterministic pseudo-random numbers, so a failure is reproducible. */
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32)
}
const randomMatrix = (n: number, r: () => number, asym = true) => {
  const m = Array.from({ length: n }, () => Array(n).fill(0))
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) if (i !== j) m[i][j] = asym || i < j ? Math.round(60 + r() * 1800) : m[j][i]
  return m
}
const cost = (d: number[][], order: number[]) => {
  const path = [0, ...order, d.length - 1]
  return path.slice(1).reduce((s, b, i) => s + d[path[i]][b], 0)
}
function* perms(xs: number[]): Generator<number[]> {
  if (xs.length <= 1) return yield xs
  for (let i = 0; i < xs.length; i++) for (const p of perms([...xs.slice(0, i), ...xs.slice(i + 1)])) yield [xs[i], ...p]
}
const reference = (d: number[][]) => Math.min(...[...perms(Array.from({ length: d.length - 2 }, (_, i) => i + 1))].map((p) => cost(d, p)))

describe('bestOrder is exactly optimal', () => {
  it('matches brute force on 300 random asymmetric road networks of 0-6 pickups', () => {
    const r = rng(42)
    for (let t = 0; t < 300; t++) {
      const d = randomMatrix(2 + (t % 7), r)
      const order = bestOrder(d, d)
      expect(cost(d, order)).toBe(reference(d))
    }
  })

  it('visits every pickup exactly once', () => {
    const r = rng(7)
    for (let k = 0; k <= MAX_PICKUPS; k++) {
      const d = randomMatrix(k + 2, r)
      expect([...bestOrder(d, d)].sort((a, b) => a - b)).toEqual(Array.from({ length: k }, (_, i) => i + 1))
    }
  })

  it('handles one-way streets (A→B differs from B→A)', () => {
    // 0=start, 1=A, 2=B, 3=dest. A→B is a long detour, B→A is direct.
    const d = [
      [0, 5, 5, 99],
      [5, 0, 500, 5],
      [5, 5, 0, 500],
      [99, 5, 500, 0],
    ]
    expect(bestOrder(d, d)).toEqual([2, 1])
  })

  it('solves the largest trip (8 pickups) quickly', () => {
    const d = randomMatrix(MAX_PICKUPS + 2, rng(1), false)
    const t = performance.now()
    const order = bestOrder(d, d)
    expect(performance.now() - t).toBeLessThan(1000)
    expect(order).toHaveLength(MAX_PICKUPS)
  })

  it('returns an order even when nothing is routable (the caller reports the gap)', () => {
    const I = Infinity
    expect(bestOrder([[0, I, I], [I, 0, I], [I, I, 0]], [[0, I, I], [I, 0, I], [I, I, 0]])).toEqual([1])
  })
})
