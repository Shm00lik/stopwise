// @vitest-environment jsdom
// My home and its QR code: set it, share it, and a friend's phone adds it from the link.
import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { readShare, shareLink } from '../core/share'
import type { Place } from '../core/store'
import { all, fakeNet, openApp, P, seed, stored, tab } from '../test/harness'

const mine: Place = { id: 'noam-home', name: 'Noam', address: 'Herzl 12, Ramat Gan', lat: 32.08, lon: 34.81 }
const setHome = (p: Place) => localStorage.setItem('stopwise.home', JSON.stringify(p))
const names = () => [...document.querySelectorAll('.place-row b')].map((b) => b.textContent)
const openLink = (p: Place) => history.replaceState(null, '', shareLink(location.href, p))

describe('my home', () => {
  it('starts as a card inviting you to add it, and saves apart from the places list', async () => {
    seed({ places: all() })
    fakeNet({ photon: () => [{ street: 'Herzl', housenumber: '12', city: 'Ramat Gan', lat: 32.08, lon: 34.81 }] })
    const { user } = openApp()
    await user.click(tab('Places'))
    await user.click(screen.getByRole('button', { name: /Add your home/ }))
    expect(screen.getByRole('heading', { name: 'My home' })).toBeTruthy()
    await user.type(screen.getByPlaceholderText('Your name, as friends will see it'), 'Noam')
    await user.type(screen.getByPlaceholderText('Street, number, city'), 'Herzl 12 Ramat Gan')
    await user.click(await screen.findByRole('button', { name: /Herzl 12/ }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('button', { name: 'My home: Noam' })).toBeTruthy()
    expect(stored<Place>('home')).toMatchObject({ name: 'Noam', lat: 32.08, lon: 34.81 })
    expect(names()).toEqual(['Home', 'Dana', 'Avi', 'Noa', 'Gym']) // not one of the places
  })

  it('can be edited and removed', async () => {
    seed({ places: all() })
    setHome(mine)
    const { user } = openApp()
    await user.click(tab('Places'))
    await user.click(screen.getByRole('button', { name: 'My home: Noam' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Delete Noam' }))
    expect(screen.getByRole('button', { name: /Add your home/ })).toBeTruthy()
    expect(stored('home')).toBeNull()
  })

  it('shows a QR code of the share link, and sends the same link from the share sheet', async () => {
    seed({ places: all() })
    setHome(mine)
    const share = vi.fn(async () => {})
    Object.assign(navigator, { share })
    const { user } = openApp()
    await user.click(tab('Places'))
    await user.click(screen.getByRole('button', { name: 'Share' }))
    expect(screen.getByRole('dialog', { name: "Noam's home" })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'QR' }).querySelector('path')!.getAttribute('d')!.length).toBeGreaterThan(1000)

    await user.click(screen.getByRole('button', { name: 'Send link' }))
    const [[{ url }]] = share.mock.calls as unknown as [[{ url: string }]]
    expect(readShare(url)).toEqual(mine)

    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('closes at once with reduced motion, where nothing slides', async () => {
    seed({ places: all() })
    setHome(mine)
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }))
    const { user } = openApp()
    await user.click(tab('Places'))
    await user.click(screen.getByRole('button', { name: 'Share' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe("a friend's link", () => {
  it('opens on a confirm screen, adds the place, and the link is gone from the address bar', async () => {
    seed({ places: [P.dana] })
    openLink(mine)
    const { user } = openApp()
    expect(screen.getByRole('heading', { name: 'Add Noam?' })).toBeTruthy()
    expect(screen.getByText('Herzl 12, Ramat Gan')).toBeTruthy()
    expect(screen.getByTestId('marker').textContent).toBe('pin@32.0800,34.8100')
    expect(location.hash).toBe('')

    const name = screen.getByDisplayValue('Noam')
    await user.clear(name)
    await user.type(name, 'Noam B')
    await user.click(screen.getByRole('button', { name: 'Add to places' }))

    expect(screen.getByRole('heading', { name: 'Places' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('Saved to your places: Noam B')
    expect(names()).toEqual(['Dana', 'Noam B'])
    expect(stored<Place[]>('places')![1]).toEqual({ ...mine, name: 'Noam B' })
    await user.click(tab('Plan'))
    await user.click(tab('Places'))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('carries my phone number to the friend who adds my home', async () => {
    seed({ places: all() })
    setHome(mine)
    const share = vi.fn(async () => {})
    Object.assign(navigator, { share })
    const { user, unmount } = openApp()
    await user.click(tab('Places'))
    await user.click(screen.getByRole('button', { name: 'My home: Noam' }))
    const phone = screen.getByLabelText('Phone') as HTMLInputElement
    expect(phone.type).toBe('tel')
    expect(phone.autocomplete).toBe('tel') // iOS can offer the owner's own number
    expect(screen.getByText(/goes with your home in the QR code/)).toBeTruthy()
    await user.type(phone, ' 050-123 4567 ')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(stored<Place>('home')!.phone).toBe('050-123 4567')
    await user.click(screen.getByRole('button', { name: 'Share' }))
    await user.click(screen.getByRole('button', { name: 'Send link' }))
    const [[{ url }]] = share.mock.calls as unknown as [[{ url: string }]]

    unmount()
    localStorage.clear() // now on the friend's phone
    seed({ places: [P.dana] })
    history.replaceState(null, '', url)
    const friend = openApp()
    await friend.user.click(screen.getByRole('button', { name: 'Add to places' }))
    expect(stored<Place[]>('places')!.find((p) => p.id === mine.id)!.phone).toBe('050-123 4567')
  })

  it('updates the address when that home is already saved', async () => {
    seed({ places: [{ ...mine, address: 'Old street 1', lat: 31.9 }, P.dana] })
    openLink(mine)
    const { user } = openApp()
    await user.click(screen.getByRole('button', { name: 'Update address' }))
    expect(stored<Place[]>('places')).toEqual([mine, P.dana])
  })

  it('changes nothing on Not now', async () => {
    seed({ places: [P.dana] })
    openLink(mine)
    const { user } = openApp()
    await user.click(screen.getByRole('button', { name: 'Not now' }))
    expect(screen.getByRole('heading', { name: 'Who are you picking up?' })).toBeTruthy()
    expect(stored<Place[]>('places')).toEqual([P.dana])
  })

  it('ignores a broken link', () => {
    seed({ places: [P.dana] })
    history.replaceState(null, '', '#add=garbage')
    openApp()
    expect(screen.getByRole('heading', { name: 'Who are you picking up?' })).toBeTruthy()
  })

  it('in iPhone Safari, offers to copy the link for the home-screen app, which takes it pasted into search', async () => {
    seed({ places: [P.dana] })
    Object.defineProperty(navigator, 'standalone', { value: false, configurable: true })
    openLink(mine)
    const { user, unmount } = openApp()
    expect(screen.getByText(/Stopwise on your home screen\?/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Link copied' })).toBeTruthy())
    const link = await navigator.clipboard.readText() // user-event's stand-in clipboard
    expect(readShare(link)).toEqual(mine)
    unmount()
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })

    // Now the home-screen app: paste into the Places search.
    const app = openApp()
    await app.user.click(tab('Places'))
    await app.user.click(screen.getByPlaceholderText('Search…'))
    await app.user.paste(link)
    expect(screen.getByRole('heading', { name: 'Add Noam?' })).toBeTruthy()
    expect(screen.queryByText(/Stopwise on your home screen\?/)).toBeNull()
  })
})
