import type { LatLon } from './links'
import { getJson } from './net'

type Props = { name?: string; street?: string; housenumber?: string; city?: string }

export const photonLabel = (p: Props) =>
  [p.name, [p.street, p.housenumber].filter(Boolean).join(' '), p.city].filter(Boolean).join(', ')

/** The house number typed in `q` (e.g. "8" in "הרצל 8, כפר יונה"), if the hit doesn't have one: OSM lacks many Israeli house numbers. */
export const missingNumber = (q: string, hit: { number?: string }) =>
  hit.number ? undefined : q.match(/(?:^|[\s,])(\d{1,4}[א-תa-z]?)(?=$|[\s,])/i)?.[1]

const ISRAEL = '34.2,29.4,35.95,33.35' // bbox: keeps out same-named streets abroad

export type Hit = { label: string; number?: string } & LatLon

/** lang 'he' → Photon's "default" = OSM local names, which are Hebrew in Israel. */
export async function searchAddress(q: string, lang: 'he' | 'en', near?: LatLon): Promise<Hit[]> {
  const bias = near ? `&lat=${near.lat}&lon=${near.lon}` : ''
  const l = lang === 'he' ? 'default' : 'en'
  const r = await getJson([`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=${l}&bbox=${ISRAEL}${bias}`])
  return r.features.map((f: { properties: Props; geometry: { coordinates: [number, number] } }) => ({
    label: photonLabel(f.properties),
    number: f.properties.housenumber,
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
  }))
}
