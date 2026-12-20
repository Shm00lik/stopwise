// Helpers for UI tests: seed storage, fake the network and GPS, render the whole app like a user opens it.
import { act, render, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import App from '../App'
import { distanceM } from '../core/geo'
import type { LatLon } from '../core/links'
import type { Place, Plan, Trip } from '../core/store'

export const P = {
  home: { id: 'home', name: 'Home', address: 'Allenby 100, Tel Aviv', lat: 32.08, lon: 34.78 },
  dana: { id: 'dana', name: 'Dana', address: 'Dizengoff 50, Tel Aviv', lat: 32.09, lon: 34.78 },
  avi: { id: 'avi', name: 'Avi', address: 'Jabotinsky 50, Ramat Gan', lat: 32.1, lon: 34.79 },
  noa: { id: 'noa', name: 'Noa', address: 'Rothschild 20, Tel Aviv', lat: 32.07, lon: 34.77 },
  gym: { id: 'gym', name: 'Gym', address: 'Yarkon 300, Tel Aviv', lat: 32.11, lon: 34.8 },
} satisfies Record<string, Place>
export const all = () => [P.home, P.dana, P.avi, P.noa, P.gym]

export function seed({ places, trip, plan, lang, tour }: { places?: Place[]; trip?: Trip; plan?: Plan; lang?: 'he' | 'en'; tour?: boolean }) {
  if (!tour) localStorage.setItem('stopwise.tour', '1') // tests start past the first-run tour unless they ask for it
  if (places) localStorage.setItem('stopwise.places', JSON.stringify(places))
  if (trip) localStorage.setItem('stopwise.lastTrip', JSON.stringify(trip))
  if (plan) localStorage.setItem('stopwise.activePlan', JSON.stringify(plan))
  localStorage.setItem('stopwise.lang', lang ?? 'en')
}
export const stored = <T,>(key: 'places' | 'home' | 'lastTrip' | 'activePlan' | 'lang'): T | null => {
  const v = localStorage.getItem('stopwise.' + key)
  return v == null ? null : key === 'lang' ? (v as T) : JSON.parse(v)
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const pts = (url: string): LatLon[] =>
  decodeURIComponent(new URL(url).pathname.split('/').pop()!)
    .split(';')
    .map((s) => s.split(',').map(Number))
    .map(([lon, lat]) => ({ lat, lon }))

/** Default road model: 10 m/s, distances as the crow flies. */
const secs = (a: LatLon, b: LatLon) => Math.round(distanceM(a, b) / 10)

type Feature = { name?: string; street?: string; housenumber?: string; city?: string; lat: number; lon: number }
export type NetOpts = {
  /** Override the drive time in seconds from a to b (null = no route). */
  dur?: (a: LatLon, b: LatLon) => number | null
  photon?: (q: string) => Feature[]
  fail?: 'routing' | 'search' | 'all'
  /** Never answer routing: lets a test see the "Planning…" state. */
  hang?: boolean
}

/** Replaces fetch with fake OSRM and Photon servers and records every request URL. */
export function fakeNet(o: NetOpts = {}) {
  const calls: string[] = []
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url.includes('photon.komoot.io')) {
      if (o.fail === 'search' || o.fail === 'all') return json({}, 500)
      const q = new URL(url).searchParams.get('q') ?? ''
      const feats = (o.photon ?? (() => []))(q)
      return json({
        features: feats.map(({ lat, lon, ...properties }) => ({ properties, geometry: { coordinates: [lon, lat] } })),
      })
    }
    if (o.fail === 'routing' || o.fail === 'all') return json({}, 503)
    if (o.hang) return new Promise<Response>(() => {})
    const p = pts(url)
    const time = (a: LatLon, b: LatLon) => (o.dur ? o.dur(a, b) : secs(a, b))
    if (url.includes('/table/')) {
      const durations = p.map((a) => p.map((b) => (a === b ? 0 : time(a, b))))
      const distances = durations.map((row) => row.map((v) => (v == null ? null : v * 10)))
      return json({ code: 'Ok', durations, distances })
    }
    if (url.includes('/route/')) {
      const legs = p.slice(1).map((b, i) => ({ duration: time(p[i], b) ?? 0 }))
      return json({
        code: 'Ok',
        routes: [{ distance: legs.reduce((a, l) => a + l.duration * 10, 0), legs, geometry: { coordinates: p.map((x) => [x.lon, x.lat]) } }],
      })
    }
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetch)
  return {
    calls,
    count: (part: string) => calls.filter((c) => c.includes(part)).length,
  }
}

/** A controllable GPS. `deny()` makes location requests fail; `move()` reports a fix to drive mode. */
export function fakeGps(start: LatLon | null = { lat: 32.08, lon: 34.78 }) {
  let pos = start
  const watchers = new Map<number, PositionCallback>()
  let nextId = 1
  const fix = (p: LatLon, accuracy = 10) => ({ coords: { latitude: p.lat, longitude: p.lon, accuracy }, timestamp: Date.now() }) as GeolocationPosition
  const geo = {
    getCurrentPosition: vi.fn((ok: PositionCallback, fail?: PositionErrorCallback) =>
      pos ? ok(fix(pos)) : fail?.({ code: 1, message: 'denied' } as GeolocationPositionError),
    ),
    watchPosition: vi.fn((ok: PositionCallback) => {
      watchers.set(nextId, ok)
      return nextId++
    }),
    clearWatch: vi.fn((id: number) => void watchers.delete(id)),
  }
  Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true })
  return {
    geo,
    deny: () => void (pos = null),
    allow: (p: LatLon) => void (pos = p),
    watching: () => watchers.size,
    move: (p: LatLon, accuracy = 10) => act(() => watchers.forEach((cb) => cb(fix(p, accuracy)))),
  }
}

/** Fix the clock (only Date: real timers keep the debounce and React running). */
export const clockAt = (d: Date) => vi.useFakeTimers({ toFake: ['Date'], now: d })
export const advanceClock = (ms: number) => vi.setSystemTime(Date.now() + ms)

export function openApp() {
  const user = userEvent.setup()
  const r = render(<App />)
  return { user, ...r }
}

/** Between Plan and Places: the friends button on Plan, the arrow on Places. Already there: a button that does nothing. */
export const tab = (name: 'Plan' | 'Places') => {
  const top = document.querySelector('.top') as HTMLElement
  const els = within(top).queryAllByRole('button', { name })
  return els[0] ?? document.createElement('button')
}
