import { describe, expect, it } from 'vitest'
import { project, rubberband, springAt } from './spring'

describe('spring', () => {
  it('starts exactly where and as fast as the finger left it', () => {
    expect(springAt(120, 900, 600, 0.35, 0)).toEqual({ x: 120, v: 900 })
  })

  it('settles on the target without overshooting, within about a response time', () => {
    let max = 0
    for (let t = 0; t <= 0.6; t += 0.005) max = Math.max(max, springAt(0, 3000, 500, 0.35, t).x)
    expect(max).toBeLessThanOrEqual(500)
    expect(springAt(0, 0, 500, 0.35, 0.35).x).toBeGreaterThan(490)
    expect(Math.abs(springAt(0, 0, 500, 0.35, 0.6).x - 500)).toBeLessThan(0.5)
  })

  it('projects a flick forward, and nothing when still', () => {
    expect(project(0)).toBe(0)
    expect(project(1000)).toBeCloseTo(499, 0)
    expect(project(-1000)).toBeCloseTo(-499, 0)
  })

  it('rubber-bands: follows less the further past the edge, never past a limit', () => {
    expect(rubberband(0, 500)).toBe(0)
    expect(rubberband(-50, 500)).toBeGreaterThan(-50)
    expect(rubberband(-50, 500)).toBeLessThan(0)
    expect(Math.abs(rubberband(-5000, 500))).toBeLessThan(500)
  })
})
