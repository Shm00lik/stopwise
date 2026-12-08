/** Always leave now. stops[i] = arrival at stop i+1 (pickups…, destination). */
export function schedule(legsS: number[], now: Date) {
  let t = now.getTime()
  return { leave: now, stops: legsS.map((s) => new Date((t += s * 1000))) }
}

/** Arrived at stop `step` at `now`: shift that and later ETAs so the rest stay relative to reality. */
export function rebase(times: number[], step: number, now: number): number[] {
  const shift = now - times[step - 1]
  return times.map((t, k) => (k >= step - 1 ? t + shift : t))
}
