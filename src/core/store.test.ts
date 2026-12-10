// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { exportJson, loadPlaces, loadTrip, parseImport, savePlaces, saveTrip, type Place } from './store'

beforeEach(() => localStorage.clear())

const p = (id: string): Place => ({ id, name: id, address: 'a', lat: 32, lon: 34.8 })

describe('store', () => {
  it('round-trips export and import', () => {
    const places = [p('a'), p('b')]
    expect(parseImport(exportJson(places))).toEqual(places)
  })
  it('rejects bad files', () => {
    expect(() => parseImport('{"version":1,"places":[{"id":"a"}]}')).toThrow('bad file')
    expect(() => parseImport('garbage')).toThrow('bad file')
    expect(() => parseImport('{"version":2,"places":[]}')).toThrow('bad file')
    expect(() => parseImport(exportJson([p('a'), p('a')]))).toThrow('bad file')
  })
  it('returns [] when nothing saved, and persists places', () => {
    expect(loadPlaces()).toEqual([])
    savePlaces([p('a')])
    expect(loadPlaces()).toEqual([p('a')])
  })
  it('drops deleted places from the last trip', () => {
    saveTrip({ startId: 'here', pickupIds: ['a', 'gone'], destId: 'd', rules: [{ kind: 'first', a: 'a' }, { kind: 'before', a: 'a', b: 'gone' }] })
    expect(loadTrip([p('a'), p('d')])).toEqual({ startId: 'here', pickupIds: ['a'], destId: 'd', rules: [{ kind: 'first', a: 'a' }] })
    // destination deleted: keep start and pickups, just clear the destination
    expect(loadTrip([p('a')])).toMatchObject({ startId: 'here', pickupIds: ['a'], destId: '' })
  })
  it('falls back to here when the start place was deleted', () => {
    saveTrip({ startId: 'x', pickupIds: [], destId: 'd' })
    expect(loadTrip([p('d')])?.startId).toBe('here')
  })
})
