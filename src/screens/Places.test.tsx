// @vitest-environment jsdom
// The Places tab as the owner uses it: add friends' homes, fix pins, reorder, search, settings, backup.
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Place } from '../core/store'
import { all, fakeGps, fakeNet, openApp, P, seed, stored, tab } from '../test/harness'

const herzl = { street: 'הרצל', city: 'כפר יונה', lat: 32.3166, lon: 34.9358 }
const dizengoff = { name: 'Dizengoff Tower', street: 'Dizengoff', housenumber: '50', city: 'Tel Aviv', lat: 32.0809, lon: 34.7741 }
const names = () => [...document.querySelectorAll('.place-row b')].map((b) => b.textContent)

describe('first run', () => {
  it('opens on Places with an empty state and a way to add the first place', () => {
    seed({})
    openApp()
    expect(screen.getByRole('heading', { name: 'Places' })).toBeTruthy()
    expect(screen.getByText(/No places yet/)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Add place' })).toHaveLength(2)
    expect(screen.queryByPlaceholderText('Search…')).toBeNull() // nothing to search yet
  })
})

describe('adding a place', () => {
  it('searches the address, keeps the typed house number when the map only knows the street, and saves', async () => {
    seed({})
    const net = fakeNet({ photon: () => [herzl] })
    const { user } = openApp()
    await user.click(screen.getAllByRole('button', { name: 'Add place' })[0])

    const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    await user.type(screen.getByPlaceholderText('e.g. Dana'), 'Yael')
    expect(save.disabled).toBe(true) // still needs a pin

    await user.type(screen.getByPlaceholderText('Street, number, city'), 'הרצל 8, כפר יונה')
    const hit = await screen.findByRole('button', { name: /הרצל, כפר יונה/ })
    expect(within(hit).getByText('street')).toBeTruthy()
    expect(net.count('photon')).toBe(1) // debounced: one request for the whole phrase
    expect(net.calls[0]).toContain('bbox=34.2,29.4,35.95,33.35')

    await user.click(hit)
    expect(screen.getByText(/House number 8 isn't on the map/)).toBeTruthy()
    expect((screen.getByPlaceholderText('Street, number, city') as HTMLInputElement).value).toBe('הרצל 8, כפר יונה')
    expect(screen.getByTestId('marker').textContent).toBe('pin@32.3166,34.9358')

    await user.click(save)
    expect(screen.getByRole('heading', { name: 'Places' })).toBeTruthy()
    expect(names()).toEqual(['Yael'])
    expect(screen.getByText('הרצל 8, כפר יונה')).toBeTruthy()
    const [saved] = stored<Place[]>('places')!
    expect(saved).toMatchObject({ name: 'Yael', address: 'הרצל 8, כפר יונה', lat: 32.3166, lon: 34.9358 })
    expect(saved.id).toBeTruthy()
  })

  it('uses the full label when the result has the house number', async () => {
    seed({})
    fakeNet({ photon: () => [dizengoff] })
    const { user } = openApp()
    await user.click(screen.getAllByRole('button', { name: 'Add place' })[0])
    await user.type(screen.getByPlaceholderText('Street, number, city'), 'Dizengoff 50 Tel Aviv')
    const hit = await screen.findByRole('button', { name: /Dizengoff Tower/ })
    expect(within(hit).queryByText('street')).toBeNull()
    await user.click(hit)
    expect((screen.getByPlaceholderText('Street, number, city') as HTMLInputElement).value).toBe('Dizengoff Tower, Dizengoff 50, Tel Aviv')
    expect(screen.queryByText(/isn't on the map/)).toBeNull()
    expect(screen.getByText(/Tap the map or drag the pin/)).toBeTruthy()
  })

  it('does not search until three characters are typed', async () => {
    seed({})
    const net = fakeNet({ photon: () => [herzl] })
    const { user } = openApp()
    await user.click(screen.getAllByRole('button', { name: 'Add place' })[0])
    await user.type(screen.getByPlaceholderText('Street, number, city'), 'הר')
    await new Promise((r) => setTimeout(r, 600))
    expect(net.count('photon')).toBe(0)
  })

  it('says so when nothing is found, and when search is down', async () => {
    seed({})
    fakeNet({ photon: () => [] })
    const { user } = openApp()
    await user.click(screen.getAllByRole('button', { name: 'Add place' })[0])
    await user.type(screen.getByPlaceholderText('Street, number, city'), 'Nowhere street')
    expect(await screen.findByText('No results. Try a street and city.')).toBeTruthy()

    fakeNet({ fail: 'search' })
    await user.type(screen.getByPlaceholderText('Street, number, city'), ' 2')
    expect(await screen.findByText(/Address search failed/)).toBeTruthy()
  })

  it('moves the pin to a tap on the map', async () => {
    seed({})
    fakeNet({ photon: () => [herzl] })
    const { user } = openApp()
    await user.click(screen.getAllByRole('button', { name: 'Add place' })[0])
    await user.type(screen.getByPlaceholderText('e.g. Dana'), 'Yael')
    await user.type(screen.getByPlaceholderText('Street, number, city'), 'הרצל 8, כפר יונה')
    await user.click(await screen.findByRole('button', { name: /הרצל/ }))
    await user.click(screen.getByRole('button', { name: 'tap map' }))
    expect(screen.getByTestId('marker').textContent).toBe('pin@32.3000,34.9000')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(stored<Place[]>('places')![0]).toMatchObject({ lat: 32.3, lon: 34.9 })
  })

  it('sets the pin from the current location, and explains when location is denied', async () => {
    seed({})
    const gps = fakeGps({ lat: 32.1234, lon: 34.8765 })
    const { user } = openApp()
    await user.click(screen.getAllByRole('button', { name: 'Add place' })[0])
    await user.click(screen.getByRole('button', { name: 'Use my current location' }))
    expect(await screen.findByTestId('marker')).toBeTruthy()
    expect(screen.getByTestId('marker').textContent).toBe('pin@32.1234,34.8765')

    gps.deny()
    await user.click(screen.getByRole('button', { name: 'Use my current location' }))
    expect(await screen.findByText(/Couldn't get your location/)).toBeTruthy()
  })

  it('discards a new place on Cancel', async () => {
    seed({})
    const { user } = openApp()
    await user.click(screen.getAllByRole('button', { name: 'Add place' })[0])
    await user.type(screen.getByPlaceholderText('e.g. Dana'), 'Ghost')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(names()).toEqual([])
    expect(stored('places')).toBeNull()
  })
})

describe('editing places', () => {
  it('renames a place and keeps its position in the list', async () => {
    seed({ places: all() })
    const { user } = openApp()
    await user.click(tab('Places'))
    await user.click(screen.getByRole('button', { name: /^Dana/ }))
    expect(screen.getByRole('heading', { name: 'Edit place' })).toBeTruthy()
    const name = screen.getByPlaceholderText('e.g. Dana')
    await user.clear(name)
    await user.type(name, '  Dana K  ')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(names()).toEqual(['Home', 'Dana K', 'Avi', 'Noa', 'Gym'])
    expect(stored<Place[]>('places')![1]).toEqual({ ...P.dana, name: 'Dana K' })
  })

  it('deletes only after confirming', async () => {
    seed({ places: all() })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const { user } = openApp()
    await user.click(tab('Places'))
    await user.click(screen.getByRole('button', { name: /^Avi/ }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(confirm).toHaveBeenLastCalledWith('Delete Avi?')
    expect(screen.getByRole('heading', { name: 'Edit place' })).toBeTruthy() // cancelled: still editing
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(names()).toEqual(['Home', 'Dana', 'Noa', 'Gym'])
    expect(stored<Place[]>('places')!.map((p) => p.id)).toEqual(['home', 'dana', 'noa', 'gym'])
  })

  it('reorders with the arrows, and the ends cannot move further', async () => {
    seed({ places: all() })
    const { user } = openApp()
    await user.click(tab('Places'))
    expect((screen.getByRole('button', { name: 'Move Home up' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Move Gym down' }) as HTMLButtonElement).disabled).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Move Gym up' }))
    await user.click(screen.getByRole('button', { name: 'Move Home down' }))
    expect(names()).toEqual(['Dana', 'Home', 'Avi', 'Gym', 'Noa'])
    expect(stored<Place[]>('places')!.map((p) => p.id)).toEqual(['dana', 'home', 'avi', 'gym', 'noa'])
  })

  it('filters by name or address, hides reordering while filtering, and says when nothing matches', async () => {
    seed({ places: all() })
    const { user } = openApp()
    await user.click(tab('Places'))
    const search = screen.getByPlaceholderText('Search…')
    await user.type(search, 'tel aviv')
    expect(names()).toEqual(['Home', 'Dana', 'Noa', 'Gym'])
    expect(screen.queryByRole('button', { name: /Move/ })).toBeNull()
    await user.clear(search)
    await user.type(search, 'RAMAT')
    expect(names()).toEqual(['Avi'])
    await user.type(search, 'zzz')
    expect(screen.getByText('No matching places.')).toBeTruthy()
  })
})

describe('settings', () => {
  it('switches to Hebrew, right-to-left, and remembers it', async () => {
    seed({ places: all() })
    const { user, unmount } = openApp()
    await user.click(tab('Places'))
    await user.click(screen.getByRole('button', { name: 'עברית' }))
    expect(screen.getByRole('heading', { name: 'מקומות' })).toBeTruthy()
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('he')
    expect(stored('lang')).toBe('he')
    unmount()
    openApp()
    expect(screen.getByRole('heading', { name: 'תכנון' })).toBeTruthy()
  })

  it('is dark by default and can switch to light', async () => {
    seed({ places: all() })
    const { user } = openApp()
    await user.click(tab('Places'))
    const sw = screen.getByRole('switch', { name: 'Dark mode' }) as HTMLInputElement
    expect(sw.checked).toBe(true)
    await user.click(sw)
    expect(sw.checked).toBe(false)
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(stored('theme')).toBe('light')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? '#f2f2f7').toBe('#f2f2f7')
  })
})

describe('backup', () => {
  const file = (text: string) => new File([text], 'stopwise-places.json', { type: 'application/json' })
  const input = () => document.querySelector('input[type=file]') as HTMLInputElement

  it('imports a valid export after confirming, replacing the list', async () => {
    seed({ places: all() })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { user } = openApp()
    await user.click(tab('Places'))
    await user.upload(input(), file(JSON.stringify({ version: 1, places: [P.gym, P.noa] })))
    await waitFor(() => expect(names()).toEqual(['Gym', 'Noa']))
    expect(confirm).toHaveBeenCalledWith('Replace your 5 saved places with the 2 in this file?')
    expect(stored<Place[]>('places')!.map((p) => p.id)).toEqual(['gym', 'noa'])
  })

  it('keeps everything when the import is cancelled or the file is not an export', async () => {
    seed({ places: all() })
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const { user } = openApp()
    await user.click(tab('Places'))
    await user.upload(input(), file(JSON.stringify({ version: 1, places: [P.gym] })))
    await waitFor(() => expect(window.confirm).toHaveBeenCalled())
    await user.upload(input(), file('{"not":"ours"}'))
    await waitFor(() => expect(alert).toHaveBeenCalledWith("That file isn't a Stopwise export. Nothing was changed."))
    expect(names()).toEqual(['Home', 'Dana', 'Avi', 'Noa', 'Gym'])
  })

  it('exports every place through the share sheet, and is disabled with no places', async () => {
    seed({ places: [P.home, P.gym] })
    let shared: File | undefined
    Object.assign(navigator, {
      canShare: () => true,
      share: vi.fn(async ({ files }: { files: File[] }) => void (shared = files[0])),
    })
    const { user } = openApp()
    await user.click(tab('Places'))
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(shared).toBeTruthy())
    expect(shared!.name).toBe('stopwise-places.json')
    expect(JSON.parse(await shared!.text())).toEqual({ version: 1, places: [P.home, P.gym] })
  })

  it('cannot export an empty list', () => {
    seed({})
    openApp()
    expect((screen.getByRole('button', { name: 'Export' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
