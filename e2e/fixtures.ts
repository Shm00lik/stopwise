// Every test gets fake routing, search and map tiles, so runs are repeatable and never load the free public servers.
import { test as base, expect, type Page } from '@playwright/test'

export type Place = { id: string; name: string; address: string; lat: number; lon: number }
export const P = {
  home: { id: 'home', name: 'Home', address: 'Allenby 100, Tel Aviv', lat: 32.08, lon: 34.78 },
  dana: { id: 'dana', name: 'Dana', address: 'Dizengoff 50, Tel Aviv', lat: 32.09, lon: 34.78 },
  avi: { id: 'avi', name: 'Avi', address: 'Jabotinsky 50, Ramat Gan', lat: 32.1, lon: 34.79 },
  noa: { id: 'noa', name: 'Noa', address: 'Rothschild 20, Tel Aviv', lat: 32.07, lon: 34.77 },
  gym: { id: 'gym', name: 'Gym', address: 'Yarkon 300, Tel Aviv', lat: 32.11, lon: 34.8 },
} satisfies Record<string, Place>
export const all = () => [P.home, P.dana, P.avi, P.noa, P.gym]

type LatLon = { lat: number; lon: number }
const idOf = (p: LatLon) => all().find((x) => Math.abs(x.lat - p.lat) < 1e-6 && Math.abs(x.lon - p.lon) < 1e-6)?.id ?? 'here'

/** Nearest-first would take Dana first; the optimal trip is Home → Avi → Dana → Gym (30 min). */
const ROADS: Record<string, number> = {
  'home>dana': 60, 'home>avi': 600, 'dana>avi': 5400, 'avi>dana': 600, 'dana>gym': 600, 'avi>gym': 540, 'home>gym': 900,
}
const drive = (a: LatLon, b: LatLon) => ROADS[`${idOf(a)}>${idOf(b)}`] ?? ROADS[`${idOf(b)}>${idOf(a)}`] ?? 300

const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64')

type Feature = { name?: string; street?: string; housenumber?: string; city?: string; lat: number; lon: number }
export type Fakes = {
  /** Make the routing servers fail (HTTP 503) until set back to false. */
  routingDown: boolean
  /** Address search answers. */
  search: (q: string) => Feature[]
  requests: string[]
}

export const test = base.extend<{ fakes: Fakes }>({
  fakes: [
    async ({ page }, use) => {
      const fakes: Fakes = { routingDown: false, search: () => [], requests: [] }
      await page.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ body: TILE, contentType: 'image/png' }))
      await page.route('https://photon.komoot.io/**', (r) => {
        fakes.requests.push(r.request().url())
        const q = new URL(r.request().url()).searchParams.get('q') ?? ''
        const features = fakes.search(q).map(({ lat, lon, ...properties }) => ({ properties, geometry: { coordinates: [lon, lat] } }))
        return r.fulfill({ json: { features } })
      })
      const osrm = (r: Parameters<Parameters<Page['route']>[1]>[0]) => {
        const url = r.request().url()
        fakes.requests.push(url)
        if (fakes.routingDown) return r.fulfill({ status: 503, body: '' })
        const pts = decodeURIComponent(new URL(url).pathname.split('/').pop()!)
          .split(';')
          .map((s) => s.split(',').map(Number))
          .map(([lon, lat]) => ({ lat, lon }))
        if (url.includes('/table/')) {
          const durations = pts.map((a, i) => pts.map((b, j) => (i === j ? 0 : drive(a, b))))
          return r.fulfill({ json: { code: 'Ok', durations, distances: durations.map((row) => row.map((v) => v * 10)) } })
        }
        const legs = pts.slice(1).map((b, i) => ({ duration: drive(pts[i], b) }))
        return r.fulfill({
          json: {
            code: 'Ok',
            routes: [{ distance: legs.reduce((s, l) => s + l.duration * 10, 0), legs, geometry: { coordinates: pts.map((p) => [p.lon, p.lat]) } }],
          },
        })
      }
      await page.route('https://routing.openstreetmap.de/**', osrm)
      await page.route('https://router.project-osrm.org/**', osrm)
      // Navigation apps: stand-in pages, so a handoff can be followed and we can come back.
      await page.route(/^https:\/\/(waze\.com|www\.google\.com)\//, (r) => r.fulfill({ contentType: 'text/html', body: '<h1>nav app</h1>' }))
      await use(fakes)
    },
    { auto: true },
  ],
})
export { expect }

/** Start the app with this saved data, as if the owner had used it before. */
export async function seed(page: Page, data: { places?: Place[]; home?: Place; lastTrip?: unknown; activePlan?: unknown; lang?: 'he' | 'en'; tour?: string | null }) {
  await page.goto('/')
  await page.evaluate((d) => {
    localStorage.clear()
    for (const [k, v] of Object.entries({ tour: '1', ...d })) if (v != null) localStorage.setItem('stopwise.' + k, typeof v === 'string' ? v : JSON.stringify(v))
  }, data)
  await page.reload()
}

export const saved = <T>(page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem('stopwise.' + k) ?? 'null'), key) as Promise<T>

/** Plan's friends button and Places' back arrow, in the header row (scoped: the Plan button shares a name). */
export const tab = (page: Page, name: string) => page.locator('.top').getByRole('button', { name })
export const cta = (page: Page) => page.locator('.cta').getByRole('button').first()
