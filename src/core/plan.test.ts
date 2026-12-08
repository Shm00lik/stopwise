import { describe, expect, it, vi } from 'vitest'
import { NoRouteError, planTrip } from './plan'
import { fetchRoute, fetchTable } from './osrm'

vi.mock('./osrm', () => ({ fetchTable: vi.fn(), fetchRoute: vi.fn() }))

const s = (name: string, lon: number) => ({ name, lat: 32, lon })
const start = s('Home', 0)
const A = s('Avi', 1)
const B = s('Dana', 2)
const dest = s('Gym', 3)

describe('planTrip', () => {
  it('orders stops optimally and schedules them', async () => {
    const d = [
      [0, 1, 10, 50],
      [1, 0, 90, 10],
      [10, 10, 0, 9],
      [50, 10, 9, 0],
    ]
    vi.mocked(fetchTable).mockResolvedValue({ dur: d, dist: d })
    vi.mocked(fetchRoute).mockResolvedValue({ legsS: [600, 600, 600], distM: 9000, geometry: [[32, 0]] })
    const now = new Date(2026, 11, 6, 10, 0)
    const p = await planTrip(start, [A, B], dest, now)
    expect(p.stops.map((x) => x.name)).toEqual(['Home', 'Dana', 'Avi', 'Gym'])
    expect(vi.mocked(fetchRoute).mock.calls[0][0]).toEqual([start, B, A, dest])
    expect(p.step).toBe(1)
    expect(new Date(p.leave)).toEqual(now)
    expect(p.times.map((t) => new Date(t).getMinutes())).toEqual([10, 20, 30])
  })

  it('names the unroutable pair', async () => {
    vi.mocked(fetchTable).mockResolvedValue({
      dur: [
        [0, 1, 2],
        [1, 0, null],
        [2, 1, 0],
      ],
      dist: [
        [0, 1, 2],
        [1, 0, null],
        [2, 1, 0],
      ],
    })
    const err = await planTrip(start, [A], B, new Date()).catch((e) => e)
    expect(err).toBeInstanceOf(NoRouteError)
    expect([err.from, err.to]).toEqual(['Avi', 'Dana'])
  })
})
