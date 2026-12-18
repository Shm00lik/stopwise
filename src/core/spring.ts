// Motion for things a finger moves (Apple, "Designing Fluid Interfaces"): springs start from where the thing is now,
// at the speed it is moving, so a gesture hands off to the animation with no seam and can be grabbed again mid-flight.

/** A critically damped spring (Apple's damping ratio 1.0: no overshoot) from x0 at v0 px/s toward target, t seconds in. */
export function springAt(x0: number, v0: number, target: number, response: number, t: number) {
  const w = (2 * Math.PI) / response
  const c1 = x0 - target
  const c2 = v0 + w * c1
  const e = Math.exp(-w * t)
  return { x: target + (c1 + c2 * t) * e, v: (c2 - w * (c1 + c2 * t)) * e }
}

/** How far a flick at v px/s would carry, decaying like iOS scrolling (Apple's projection). */
export const project = (v: number, rate = 0.998) => ((v / 1000) * rate) / (1 - rate)

/** Past a boundary, follow the finger less and less, instead of stopping dead. */
export const rubberband = (over: number, size: number, c = 0.55) => (over * size * c) / (size + c * Math.abs(over))
