import type { LatLon } from './links'

export const ARRIVE_RADIUS_M = 100

/** Haversine distance in metres. */
export function distanceM(a: LatLon, b: LatLon): number {
  const r = (d: number) => (d * Math.PI) / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

/** At the stop: within the radius, and the GPS fix is precise enough to trust. */
export const isAt = (pos: LatLon & { accuracy: number }, stop: LatLon, radius = ARRIVE_RADIUS_M) =>
  pos.accuracy <= radius && distanceM(pos, stop) <= radius
