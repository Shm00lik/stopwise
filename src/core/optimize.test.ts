// The optimizer must be exactly optimal: check it against a plain "try every order" reference on many random cities.
import { describe, expect, it } from 'vitest'
import { bestOrder, MAX_PICKUPS, obeys, type Rule } from './optimize'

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
const reference = (d: number[][], ok: (o: number[]) => boolean = () => true) =>
  Math.min(...[...perms(Array.from({ length: d.length - 2 }, (_, i) => i + 1))].filter(ok).map((p) => cost(d, p)))

describe('bestOrder is exactly optimal', () => {
  it('matches brute force on 300 random asymmetric road networks of 0-6 pickups', () => {
    const r = rng(42)
    for (let t = 0; t < 300; t++) {
      const d = randomMatrix(2 + (t % 7), r)
      const order = bestOrder(d, d)!
      expect(cost(d, order)).toBe(reference(d))
    }
  })

  it('visits every pickup exactly once', () => {
    const r = rng(7)
    for (let k = 0; k <= MAX_PICKUPS; k++) {
      const d = randomMatrix(k + 2, r)
      expect([...bestOrder(d, d)!].sort((a, b) => a - b)).toEqual(Array.from({ length: k }, (_, i) => i + 1))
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
    const order = bestOrder(d, d)!
    expect(performance.now() - t).toBeLessThan(1000)
    expect(order).toHaveLength(MAX_PICKUPS)
  })

  it('returns an order even when nothing is routable (the caller reports the gap)', () => {
    const I = Infinity
    expect(bestOrder([[0, I, I], [I, 0, I], [I, I, 0]], [[0, I, I], [I, 0, I], [I, I, 0]])).toEqual([1])
  })
})

describe('trip rules', () => {
  const ids = ['a', 'b', 'c', 'd', 'e']
  const RULES: Rule[][] = [
    [{ kind: 'first', a: 'c' }],
    [{ kind: 'notFirst', a: 'a' }, { kind: 'last', a: 'b' }],
    [{ kind: 'notLast', a: 'e' }, { kind: 'before', a: 'd', b: 'a' }],
    [{ kind: 'before', a: 'b', b: 'c' }, { kind: 'before', a: 'c', b: 'a' }, { kind: 'notFirst', a: 'b' }],
  ]

  it('finds the fastest order that obeys the rules', () => {
    const r = rng(3)
    for (let t = 0; t < 200; t++) {
      const d = randomMatrix(7, r)
      const ok = obeys(RULES[t % RULES.length], ids)
      const order = bestOrder(d, d, ok)!
      expect(ok(order)).toBe(true)
      expect(cost(d, order)).toBe(reference(d, ok))
    }
  })

  it('reads each rule kind', () => {
    const ok = (rules: Rule[], order: number[]) => obeys(rules, ['a', 'b', 'c'])(order)
    expect(ok([{ kind: 'first', a: 'b' }], [2, 1, 3])).toBe(true)
    expect(ok([{ kind: 'first', a: 'b' }], [1, 2, 3])).toBe(false)
    expect(ok([{ kind: 'notFirst', a: 'b' }], [2, 1, 3])).toBe(false)
    expect(ok([{ kind: 'last', a: 'a' }], [2, 3, 1])).toBe(true)
    expect(ok([{ kind: 'notLast', a: 'a' }], [2, 3, 1])).toBe(false)
    expect(ok([{ kind: 'before', a: 'c', b: 'a' }], [3, 2, 1])).toBe(true)
    expect(ok([{ kind: 'before', a: 'c', b: 'a' }], [1, 3, 2])).toBe(false)
    expect(ok([{ kind: 'first', a: 'zz' }], [1, 2, 3])).toBe(true) // not on this trip: ignored
  })

  it('returns null when the rules contradict each other', () => {
    const d = randomMatrix(5, rng(9))
    const rules: Rule[] = [{ kind: 'before', a: 'a', b: 'b' }, { kind: 'before', a: 'b', b: 'a' }]
    expect(bestOrder(d, d, obeys(rules, ['a', 'b', 'c']))).toBeNull()
  })
})
