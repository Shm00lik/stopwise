import type { LatLon } from './links'
import { getJson } from './net'

const SERVERS = ['https://routing.openstreetmap.de/routed-car', 'https://router.project-osrm.org']
const coords = (pts: LatLon[]) => pts.map((p) => `${p.lon},${p.lat}`).join(';')
const urls = (path: string) => SERVERS.map((s) => s + path)

// shortcut: in-memory only, lost on reload; fine for "plan again" within a session
const cache = new Map<string, { at: number; v: Promise<any> }>()
function cached(key: string, load: () => Promise<any>) {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.v
  const v = load()
  v.catch(() => cache.delete(key))
  cache.set(key, { at: Date.now(), v })
  return v
}

export type Matrix = { dur: (number | null)[][]; dist: (number | null)[][] }

export async function fetchTable(pts: LatLon[]): Promise<Matrix> {
  const path = `/table/v1/driving/${coords(pts)}?annotations=duration,distance`
  const r = await cached(path, () => getJson(urls(path)))
  return { dur: r.durations, dist: r.distances }
}

export async function fetchRoute(pts: LatLon[]): Promise<{ legsS: number[]; distM: number; geometry: [number, number][] }> {
  const path = `/route/v1/driving/${coords(pts)}?overview=full&geometries=geojson`
  const r = await cached(path, () => getJson(urls(path)))
  const route = r.routes[0]
  return {
    legsS: route.legs.map((l: { duration: number }) => l.duration),
    distM: route.distance,
    geometry: route.geometry.coordinates.map(([lon, lat]: [number, number]) => [lat, lon]),
  }
}
