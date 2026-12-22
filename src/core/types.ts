import type { Rule } from './optimize'

export type Place = { id: string; name: string; address: string; lat: number; lon: number; phone?: string }
export type Trip = { startId: string | 'here'; pickupIds: string[]; destId: string; rules?: Rule[] }
export type Stop = { id?: string; name: string; lat: number; lon: number; phone?: string } // id: the place, for its colour; absent for "here" and old plans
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


/** Drops rules about people who are no longer picked up. */
export const keepRules = (rules: Rule[] = [], pickupIds: string[]) =>
  rules.filter((r) => pickupIds.includes(r.a) && (!r.b || pickupIds.includes(r.b)))


