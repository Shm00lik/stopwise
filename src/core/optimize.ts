export const MAX_PICKUPS = 8

/**
 * Exact best pickup order by checking every order (k ≤ 8 → ≤ 40,320 orders).
 * Index 0 = start, 1..k = pickups, last = destination. Minimizes total duration, then distance.
 * Unroutable cells should be Infinity. Returns pickup indices in visit order.
 */
export function bestOrder(dur: number[][], dist: number[][]): number[] {
  const n = dur.length
  const k = n - 2
  if (k > MAX_PICKUPS) throw new Error('too many pickups')
  const dest = n - 1
  let best: number[] = Array.from({ length: k }, (_, i) => i + 1)
  let bestScore: [number, number] = [Infinity, Infinity]
  const path: number[] = []
  const used = Array(n).fill(false)

  const go = (prev: number, d: number, m: number) => {
    if (d > bestScore[0]) return // prune: already slower than the best full route
    if (path.length === k) {
      const td = d + dur[prev][dest]
      const tm = m + dist[prev][dest]
      if (td < bestScore[0] || (td === bestScore[0] && tm < bestScore[1])) {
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
