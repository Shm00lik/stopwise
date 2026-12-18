import type { Rule } from './optimize'

export type Place = { id: string; name: string; address: string; lat: number; lon: number }
export type Trip = { startId: string | 'here'; pickupIds: string[]; destId: string; rules?: Rule[] }
export type Stop = { id?: string; name: string; lat: number; lon: number } // id: the place, for its colour; absent for "here" and old plans
/** Snapshot of stops (not ids) so drive mode survives edits/deletes of places. */
export type Plan = {
  stops: Stop[] // start, pickups in order, destination
  legsS: number[]
  distM: number
  geometry: [number, number][]
  leave: number
  times: number[] // arrival at stops[1..]
  step: number // index into stops of the next stop to drive to (1-based over stops)
  fromHere?: boolean // start was "current location": whole-route links start from wherever you are
  driving?: boolean // Start driving pressed; reopening the app resumes drive mode only then
  navApp?: 'waze' | 'gmaps' // last app used in drive mode, auto-opened for the next stop
}

const K = { home: 'stopwise.home', places: 'stopwise.places', trip: 'stopwise.lastTrip', plan: 'stopwise.activePlan' }

function load<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : null
  } catch {
    return null
  }
}
const save = (key: string, v: unknown) =>
  v == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v))

export const loadPlaces = () => load<Place[]>(K.places) ?? []
export const savePlaces = (p: Place[]) => save(K.places, p)
/** Your own home: kept apart from the places list, for sharing by QR code. */
export const loadHome = () => load<Place>(K.home)
export const saveHome = (p: Place | null) => save(K.home, p)
export const saveTrip = (t: Trip) => save(K.trip, t)
export const loadPlan = () => load<Plan>(K.plan)
export const savePlan = (p: Plan | null) => save(K.plan, p)

export function loadTrip(places: Place[]): Trip | null {
  const t = load<Trip>(K.trip)
  const ids = new Set(places.map((p) => p.id))
  if (!t) return null
  const pickupIds = t.pickupIds.filter((id) => ids.has(id))
  return {
    startId: ids.has(t.startId) ? t.startId : 'here',
    pickupIds,
    destId: ids.has(t.destId) ? t.destId : '',
    rules: keepRules(t.rules, pickupIds),
  }
}

/** Drops rules about people who are no longer picked up. */
export const keepRules = (rules: Rule[] = [], pickupIds: string[]) =>
  rules.filter((r) => pickupIds.includes(r.a) && (!r.b || pickupIds.includes(r.b)))

export const exportJson = (places: Place[]) => JSON.stringify({ version: 1, places }, null, 2)

const isPlace = (p: any): p is Place =>
  p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.address === 'string' &&
  Number.isFinite(p.lat) && Number.isFinite(p.lon)

export function parseImport(text: string): Place[] {
  let data: any
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('bad file')
  }
  if (data?.version !== 1 || !Array.isArray(data.places) || !data.places.every(isPlace)) throw new Error('bad file')
  if (new Set(data.places.map((p: Place) => p.id)).size !== data.places.length) throw new Error('bad file')
  return data.places.map(({ id, name, address, lat, lon }: Place) => ({ id, name, address, lat, lon }))
}
