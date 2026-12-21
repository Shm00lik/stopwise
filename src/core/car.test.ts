// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { carIntentUrl, carPayload, endCar, sendToCar } from './car'
import type { Plan } from './store'

const plan: Plan = {
  stops: [
    { name: 'Home', lat: 32.08, lon: 34.78 },
    { id: 'dana', name: 'Dana; "D=1"', lat: 32.09, lon: 34.78, address: 'Dizengoff 50', phone: '050-1234567' },
    { name: 'Gym', lat: 32.11, lon: 34.8 },
  ],
  legsS: [300, 600], distM: 5000, geometry: [], leave: 1000, times: [2000, 3000], step: 1, navApp: 'gmaps',
}

describe('car hand-off', () => {
  it('lists stops in order with ETAs, start at leave time', () => {
    const p = carPayload(plan)
    expect(p.nav).toBe('gmaps')
    expect(p.stops.map((s) => [s.name, s.eta])).toEqual([['Home', 1000], ['Dana; "D=1"', 2000], ['Gym', 3000]])
    expect(p.stops[1]).toMatchObject({ id: 'dana', address: 'Dizengoff 50', phone: '050-1234567' })
  })
  it('defaults to Waze', () => expect(carPayload({ ...plan, navApp: undefined }).nav).toBe('waze'))
  it('builds an intent URL whose payload survives ; and = in names', () => {
    const url = carIntentUrl(plan, 'https://x.io/stopwise/#/a')
    expect(url.startsWith('intent://trip#Intent;scheme=stopwise;package=il.stopwise.car;S.trip=')).toBe(true)
    const trip = url.split(';S.trip=')[1].split(';S.browser_fallback_url=')[0]
    expect(JSON.parse(decodeURIComponent(trip))).toEqual(carPayload(plan))
    expect(url).toContain('S.browser_fallback_url=https%3A%2F%2Fx.io%2Fstopwise%2F%23no-car-app;end')
  })

  describe('sendToCar', () => {
    afterEach(() => { delete (window as unknown as { StopwiseCar?: unknown }).StopwiseCar })

    it('uses the shell app bridge when it exists', () => {
      const send = vi.fn()
      ;(window as unknown as { StopwiseCar: unknown }).StopwiseCar = { send }
      sendToCar(plan)
      expect(send).toHaveBeenCalledOnce()
      expect(JSON.parse(send.mock.calls[0][0]).stops).toHaveLength(3)
    })

    it('tells the shell app to clear the trip on End trip', () => {
      const clear = vi.fn()
      ;(window as unknown as { StopwiseCar: unknown }).StopwiseCar = { send: vi.fn(), clear }
      endCar()
      expect(clear).toHaveBeenCalledOnce()
    })

    it('does nothing on desktop (no bridge, not Android)', () => {
      expect(() => sendToCar(plan)).not.toThrow()
    })
  })
})
