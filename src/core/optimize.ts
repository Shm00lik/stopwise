export const MAX_PICKUPS = 8

/** A trip rule about pickups, by place id. "A after B" is stored as "B before A". */
export type Rule = { kind: 'first' | 'notFirst' | 'last' | 'notLast' | 'before'; a: string; b?: string }

/** Turns rules into a check on a pickup order (matrix indices; ids[i - 1] is pickup i). */
export const obeys = (rules: Rule[], ids: string[]) => (order: number[]) => {
  const pos = (id?: string) => order.findIndex((i) => ids[i - 1] === id)
  return rules.every((r) => {
    const a = pos(r.a)
    if (a < 0) return true // not picked up on this trip
    if (r.kind === 'first') return a === 0
    if (r.kind === 'notFirst') return a !== 0
    if (r.kind === 'last') return a === order.length - 1
    if (r.kind === 'notLast') return a !== order.length - 1
    const b = pos(r.b)
    return b < 0 || a < b
  })
}

/**
 * Exact best pickup order by checking every order (k ≤ 8 → ≤ 40,320 orders).
 * Index 0 = start, 1..k = pickups, last = destination. Minimizes total duration, then distance.
 * Unroutable cells should be Infinity. Returns pickup indices in visit order, or null if no order passes `ok`.
 */
export function bestOrder(dur: number[][], dist: number[][], ok: (order: number[]) => boolean = () => true): number[] | null {
  const n = dur.length
  const k = n - 2
  if (k > MAX_PICKUPS) throw new Error('too many pickups')
  const dest = n - 1
  let best: number[] | null = null
  let bestScore: [number, number] = [Infinity, Infinity]
  const path: number[] = []
  const used = Array(n).fill(false)

  const go = (prev: number, d: number, m: number) => {
    if (d > bestScore[0]) return // prune: already slower than the best full route
    if (path.length === k) {
      if (!ok(path)) return
      const td = d + dur[prev][dest]
      const tm = m + dist[prev][dest]
      if (!best || td < bestScore[0] || (td === bestScore[0] && tm < bestScore[1])) {
        bestScore = [td, tm]
        best = [...path]
      }
      return
    }
    for (let i = 1; i <= k; i++) {
      if (used[i]) continue
      used[i] = true
      path.push(i)
      go(i, d + dur[prev][i], m + dist[prev][i])
      path.pop()
      used[i] = false
    }
  }
  go(0, 0, 0)
  return best
}
