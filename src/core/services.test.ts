// What we send to the free services and how we read their answers. No real network: fetch is replaced.
import { describe, expect, it, vi } from 'vitest'
import { getJson, NetError } from './net'
import { fetchRoute, fetchTable } from './osrm'
import { searchAddress } from './photon'

const ok = (body: unknown) => new Response(JSON.stringify(body))
const stubFetch = (...answers: (Response | Error)[]) => {
  const f = vi.fn(async (_url: string) => {
    const a = answers.length > 1 ? answers.shift()! : answers[0]
    if (a instanceof Error) throw a
    return a.clone()
  })
  vi.stubGlobal('fetch', f)
  return f
}

describe('getJson', () => {
  it('gives up on a server that hangs and tries the next one', async () => {
    const f = vi.fn((url: string, { signal }: { signal: AbortSignal }) =>
      url.includes('slow')
        ? new Promise<Response>((_, fail) => signal.addEventListener('abort', () => fail(signal.reason)))
        : Promise.resolve(ok({ fast: true })),
    )
    vi.stubGlobal('fetch', f)
    expect(await getJson(['https://slow', 'https://fast'], 50)).toEqual({ fast: true })
  })

  it('reports offline when the phone has no connection', async () => {
    stubFetch(new TypeError('network'))
    vi.stubGlobal('navigator', { onLine: false })
    const e = await getJson(['https://x']).catch((x) => x)
    expect(e).toBeInstanceOf(NetError)
    expect(e.kind).toBe('offline')
  })

  it('treats a non-JSON answer as a failure', async () => {
    stubFetch(new Response('<html>oops</html>'))
    await expect(getJson(['https://x'])).rejects.toBeInstanceOf(NetError)
  })
})

describe('OSRM', () => {
  it('reads a route: legs, total distance, and the line flipped to lat,lon', async () => {
    const f = stubFetch(
      ok({ routes: [{ distance: 4200, legs: [{ duration: 100 }, { duration: 250 }], geometry: { coordinates: [[34.7, 32.0], [34.8, 32.1]] } }] }),
    )
    const r = await fetchRoute([{ lat: 32.0, lon: 34.7 }, { lat: 32.05, lon: 34.75 }, { lat: 32.1, lon: 34.8 }])
    expect(r).toEqual({ legsS: [100, 250], distM: 4200, geometry: [[32.0, 34.7], [32.1, 34.8]] })
    expect(f.mock.calls[0][0]).toBe(
      'https://routing.openstreetmap.de/routed-car/route/v1/driving/34.7,32;34.75,32.05;34.8,32.1?overview=full&geometries=geojson',
    )
  })

  it('reuses an identical request within 10 minutes instead of asking again', async () => {
    const f = stubFetch(ok({ durations: [[0]], distances: [[0]] }))
    const pts = [{ lat: 31.5, lon: 34.5 }, { lat: 31.6, lon: 34.6 }]
    await fetchTable(pts)
    await fetchTable(pts)
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('asks again after a failure instead of remembering it', async () => {
    const f = stubFetch(new TypeError('down'), new TypeError('down'), ok({ durations: [[1]], distances: [[2]] }))
    const pts = [{ lat: 31.7, lon: 34.7 }, { lat: 31.8, lon: 34.8 }]
    await expect(fetchTable(pts)).rejects.toBeInstanceOf(NetError)
    expect(await fetchTable(pts)).toEqual({ dur: [[1]], dist: [[2]] })
    expect(f).toHaveBeenCalledTimes(3) // primary + fallback, then primary again
  })

  it('uses the fallback server when the first is down', async () => {
    const f = stubFetch(new Response('', { status: 502 }), ok({ durations: [[0]], distances: [[0]] }))
    await fetchTable([{ lat: 31.9, lon: 34.9 }])
    expect(f.mock.calls[1][0]).toContain('https://router.project-osrm.org/table/v1/driving/')
  })
})

describe('Photon address search', () => {
  const feature = { properties: { street: 'הרצל', housenumber: '8', city: 'כפר יונה' }, geometry: { coordinates: [34.93, 32.31] } }

  it('searches in Hebrew local names, inside Israel, near the user', async () => {
    const f = stubFetch(ok({ features: [feature] }))
    const hits = await searchAddress('הרצל 8 כפר יונה', 'he', { lat: 32.1, lon: 34.8 })
    const url = new URL(f.mock.calls[0][0] as string)
    expect(url.searchParams.get('q')).toBe('הרצל 8 כפר יונה')
    expect(url.searchParams.get('lang')).toBe('default')
    expect(url.searchParams.get('bbox')).toBe('34.2,29.4,35.95,33.35')
    expect([url.searchParams.get('lat'), url.searchParams.get('lon')]).toEqual(['32.1', '34.8'])
    expect(hits).toEqual([{ label: 'הרצל 8, כפר יונה', number: '8', lat: 32.31, lon: 34.93 }])
  })

  it('searches in English without a location bias', async () => {
    const f = stubFetch(ok({ features: [] }))
    expect(await searchAddress('Herzl 8', 'en')).toEqual([])
    const url = new URL(f.mock.calls[0][0] as string)
    expect(url.searchParams.get('lang')).toBe('en')
    expect(url.searchParams.has('lat')).toBe(false)
  })
})
