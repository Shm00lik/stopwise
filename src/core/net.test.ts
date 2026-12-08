import { afterEach, describe, expect, it, vi } from 'vitest'
import { getJson, NetError } from './net'
import { fetchTable } from './osrm'
import { missingNumber, photonLabel } from './photon'

const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)))
afterEach(() => vi.unstubAllGlobals())

describe('getJson', () => {
  it('falls back to the second server', async () => {
    const f = vi.fn().mockRejectedValueOnce(new TypeError('down')).mockReturnValueOnce(ok({ a: 1 }))
    vi.stubGlobal('fetch', f)
    expect(await getJson(['https://x', 'https://y'])).toEqual({ a: 1 })
    expect(f.mock.calls[1][0]).toBe('https://y')
  })
  it('falls back on HTTP errors too', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('', { status: 503 })).mockReturnValueOnce(ok(1)))
    expect(await getJson(['https://x', 'https://y'])).toBe(1)
  })
  it('throws NetError when all fail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')))
    await expect(getJson(['https://x', 'https://y'])).rejects.toBeInstanceOf(NetError)
  })
})

describe('fetchTable', () => {
  it('sends lon,lat and reads matrices', async () => {
    const f = vi.fn().mockReturnValue(ok({ code: 'Ok', durations: [[0, 1], [1, 0]], distances: [[0, 2], [2, 0]] }))
    vi.stubGlobal('fetch', f)
    const r = await fetchTable([{ lat: 32.1, lon: 34.8 }, { lat: 32.2, lon: 34.9 }])
    expect(f.mock.calls[0][0]).toContain('/table/v1/driving/34.8,32.1;34.9,32.2?annotations=duration,distance')
    expect(r).toEqual({ dur: [[0, 1], [1, 0]], dist: [[0, 2], [2, 0]] })
  })
})

describe('photonLabel', () => {
  it('joins the present parts', () => {
    expect(photonLabel({ name: 'מגדל דיזנגוף', street: 'דיזנגוף', housenumber: '50', city: 'תל אביב-יפו' })).toBe(
      'מגדל דיזנגוף, דיזנגוף 50, תל אביב-יפו',
    )
    expect(photonLabel({ street: 'הרצל', city: 'חולון' })).toBe('הרצל, חולון')
  })
})

describe('missingNumber', () => {
  it('returns the typed house number when the hit has none', () => {
    expect(missingNumber('הרצל 8, כפר יונה', {})).toBe('8')
    expect(missingNumber('הרצל 12א כפר יונה', {})).toBe('12א')
  })
  it('is undefined when the hit has a number or none was typed', () => {
    expect(missingNumber('דיזנגוף 50 תל אביב', { number: '50' })).toBeUndefined()
    expect(missingNumber('הרצל, כפר יונה', {})).toBeUndefined()
  })
})
