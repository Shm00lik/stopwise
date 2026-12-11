import { describe, expect, it } from 'vitest'
import { bestOrder } from './optimize'
import { leaveAt, rebase, schedule } from './times'
import { distanceM, isAt } from './geo'
import { gmapsWebUrl, wazeUrl } from './links'

const at = (h: number, m: number, day = 6) => new Date(2026, 11, day, h, m)

describe('bestOrder', () => {
  it('beats nearest-first', () => {
    // 0=start, 1=A, 2=B, 3=dest. Greedy: start->A(1) ->B(90) ->dest(9) = 100. Best: start->B(10) ->A(10) ->dest(10) = 30
    const d = [
      [0, 1, 10, 50],
      [1, 0, 90, 10],
      [10, 10, 0, 9],
      [50, 10, 9, 0],
    ]
    expect(bestOrder(d, d)).toEqual([2, 1])
  })
  it('handles 0 and 1 pickups', () => {
    expect(bestOrder([[0, 5], [5, 0]], [[0, 5], [5, 0]])).toEqual([])
    const m = [[0, 1, 2], [1, 0, 1], [2, 1, 0]]
    expect(bestOrder(m, m)).toEqual([1])
  })
  it('breaks duration ties by distance', () => {
    const dur = [
      [0, 10, 10, 0],
      [0, 0, 10, 10],
      [0, 10, 0, 10],
      [0, 0, 0, 0],
    ]
    const dist = [
      [0, 100, 1, 0],
      [0, 0, 100, 1],
      [0, 1, 0, 100],
      [0, 0, 0, 0],
    ]
    // 1,2: 100+100+100 ; 2,1: 1+1+1
    expect(bestOrder(dur, dist)).toEqual([2, 1])
  })
  it('treats Infinity as unroutable', () => {
    const I = Infinity
    const d = [
      [0, 1, 5, 9],
      [1, 0, I, 9],
      [5, 1, 0, 9],
      [9, 9, 1, 0],
    ]
    expect(bestOrder(d, d)).toEqual([2, 1])
  })
  it('rejects more than 8 pickups', () => {
    const n = 11
    const m = Array.from({ length: n }, () => Array(n).fill(1))
    expect(() => bestOrder(m, m)).toThrow('too many pickups')
  })
})

describe('times', () => {
  it('leaves now and adds legs', () => {
    const s = schedule([600, 300], at(10, 0))
    expect(s.leave).toEqual(at(10, 0))
    expect(s.stops).toEqual([at(10, 10), at(10, 15)])
  })
  it('rebases the current and later stops on arrival', () => {
    const t = [at(10, 10), at(10, 15), at(10, 30)].map((d) => d.getTime())
    // arrived at stop 2 at 10:20 (5 min late): stop 1 untouched, stops 2-3 shift +5
    expect(rebase(t, 2, at(10, 20).getTime())).toEqual([at(10, 10), at(10, 20), at(10, 35)].map((d) => d.getTime()))
  })
  it('shifts departure and every ETA when leaving later than planned, never earlier', () => {
    const p = { leave: at(10, 0).getTime(), times: [at(10, 10), at(10, 15)].map((d) => d.getTime()) }
    expect(leaveAt(p, at(10, 7).getTime())).toEqual({ leave: at(10, 7).getTime(), times: [at(10, 17), at(10, 22)].map((d) => d.getTime()) })
    expect(leaveAt(p, at(9, 55).getTime())).toEqual(p)
  })
})

describe('geo', () => {
  const stop = { lat: 32.0755, lon: 34.7755 }
  it('measures distance', () => {
    // 0.001° latitude ≈ 111 m
    expect(Math.round(distanceM(stop, { lat: 32.0765, lon: 34.7755 }))).toBe(111)
  })
  it('detects arrival within 100 m only with a decent fix', () => {
    expect(isAt({ lat: 32.0760, lon: 34.7755, accuracy: 20 }, stop)).toBe(true) // ~56 m
    expect(isAt({ lat: 32.0770, lon: 34.7755, accuracy: 20 }, stop)).toBe(false) // ~167 m
    expect(isAt({ lat: 32.0755, lon: 34.7755, accuracy: 500 }, stop)).toBe(false) // fix too vague
  })
})

describe('links', () => {
  const a = { lat: 32.1, lon: 34.8 }
  const b = { lat: 32.2, lon: 34.9 }
  const c = { lat: 32.3, lon: 35 }
  it('waze', () => {
    expect(wazeUrl(a)).toBe('https://waze.com/ul?ll=32.1,34.8&navigate=yes')
  })
  it('google maps (https universal link opens the app when installed)', () => {
    expect(gmapsWebUrl(null, [a])).toBe('https://www.google.com/maps/dir/?api=1&destination=32.1,34.8&travelmode=driving')
    expect(gmapsWebUrl(a, [b, c])).toBe(
      'https://www.google.com/maps/dir/?api=1&origin=32.1,34.8&destination=32.3,35&waypoints=32.2,34.9&travelmode=driving',
    )
  })
})
