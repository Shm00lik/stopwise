import { bestOrder } from './optimize'
import { fetchRoute, fetchTable } from './osrm'
import type { Plan, Stop } from './store'
import { schedule } from './times'

export class NoRouteError extends Error {
  from: string
  to: string
  constructor(from: string, to: string) {
    super(`no route ${from} → ${to}`)
    this.from = from
    this.to = to
  }
}

/** No pickup order satisfies the trip's rules. */
export class RulesError extends Error {}

export async function planTrip(start: Stop, pickups: Stop[], dest: Stop, now: Date, ok?: (order: number[]) => boolean): Promise<Plan> {
  const pts = [start, ...pickups, dest]
  const { dur, dist } = await fetchTable(pts)
  const inf = (m: (number | null)[][]) => m.map((row) => row.map((v) => v ?? Infinity))
  const D = inf(dur)
  const order = bestOrder(D, inf(dist), ok)
  if (!order) throw new RulesError('rules conflict')
  const path = [0, ...order, pts.length - 1]
  for (let i = 1; i < path.length; i++) {
    if (D[path[i - 1]][path[i]] === Infinity) throw new NoRouteError(pts[path[i - 1]].name, pts[path[i]].name)
  }

  const stops = path.map((i) => pts[i])
  const route = await fetchRoute(stops)
  const s = schedule(route.legsS, now)
  return {
    stops,
    legsS: route.legsS,
    distM: route.distM,
    geometry: route.geometry,
    leave: s.leave.getTime(),
    times: s.stops.map((d) => d.getTime()),
    step: 1,
  }
}
