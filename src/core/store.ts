import { keepRules, type Place, type Plan, type Trip } from './types'

export { keepRules }
export type { Place, Plan, Stop, Trip } from './types'

const K = { home: 'stopwise.home', places: 'stopwise.places', trip: 'stopwise.lastTrip', plan: 'stopwise.activePlan', tour: 'stopwise.tour', recent: 'stopwise.recentDests' }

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

/** The first-run tour is shown once; anything stored here means it was finished or skipped. */
export const tourSeen = () => localStorage.getItem(K.tour) != null
export const markTourSeen = () => localStorage.setItem(K.tour, '1')

/** The last few destinations, newest first: one-tap chips on Plan. */
export const loadRecent = () => load<string[]>(K.recent) ?? []
export const pushRecent = (id: string) => save(K.recent, [id, ...loadRecent().filter((x) => x !== id)].slice(0, 3))
