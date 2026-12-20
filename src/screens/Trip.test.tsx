// @vitest-environment jsdom
// Planning a trip and reading the result, the way the owner does it standing by the car.
import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { LatLon } from '../core/links'
import type { Place, Plan, Trip } from '../core/store'
import { all, clockAt, fakeGps, fakeNet, openApp, P, seed, stored, tab } from '../test/harness'

const NOW = new Date(2026, 11, 8, 17, 0)
const idOf = (p: LatLon) => all().find((x) => x.lat === p.lat && x.lon === p.lon)?.id ?? 'here'

// A road network where nearest-first loses: Dana is closest to Home, but Avi → Dana → Gym is faster overall.
const ROADS: Record<string, number> = {
  'home>dana': 60, 'home>avi': 600, 'dana>avi': 5400, 'avi>dana': 600, 'dana>gym': 600, 'avi>gym': 540, 'home>gym': 900,
}
const roads = (a: LatLon, b: LatLon) => ROADS[`${idOf(a)}>${idOf(b)}`] ?? ROADS[`${idOf(b)}>${idOf(a)}`] ?? 300

const select = (label: string) => screen.getByRole('combobox', { name: label }) as HTMLSelectElement
const chip = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}$`) }) as HTMLButtonElement
const planBtn = () => within(document.querySelector('.cta') as HTMLElement).getByRole('button') as HTMLButtonElement
const stopNames = () => [...document.querySelectorAll('.stops .sname')].map((e) => e.textContent)
const stopTimes = () => [...document.querySelectorAll('.stops time')].map((e) => e.textContent)
const markers = () => screen.getAllByTestId('marker').map((m) => m.textContent!.split('@')[0])

async function planHomeToGym(user: ReturnType<typeof openApp>['user'], pickups = ['Dana', 'Avi']) {
  await user.selectOptions(select('From'), 'home')
  for (const p of pickups) await user.click(chip(p))
  await user.selectOptions(select('To'), 'gym')
  await user.click(planBtn())
}

describe('the plan form', () => {
  it('opens on Plan once places exist, starting from the current location, and needs a destination', () => {
    seed({ places: all() })
    openApp()
    expect(screen.getByRole('heading', { name: 'Who are you picking up?' })).toBeTruthy()
    expect(select('From').value).toBe('here')
    expect(planBtn().disabled).toBe(true)
  })

  it("won't pick up the start or the destination", async () => {
    seed({ places: all() })
    const { user } = openApp()
    await user.click(chip('Gym'))
    expect(chip('Gym').getAttribute('aria-pressed')).toBe('true')
    await user.selectOptions(select('To'), 'gym') // was a pickup: dropped from pickups
    expect(chip('Gym').getAttribute('aria-pressed')).toBe('false')
    expect(chip('Gym').disabled).toBe(true)
    await user.selectOptions(select('From'), 'home')
    expect(chip('Home').disabled).toBe(true)
    expect((within(select('From')).getByRole('option', { name: 'Gym' }) as HTMLOptionElement).disabled).toBe(true) // start can't be the destination
    expect(planBtn().disabled).toBe(false)
  })

  it('offers my home as the start or the destination, but not as a pickup', async () => {
    seed({ places: all() })
    localStorage.setItem('stopwise.home', JSON.stringify({ id: 'mine', name: 'Noam', address: 'Herzl 12, Ramat Gan', lat: 32.05, lon: 34.8 }))
    fakeNet()
    const { user } = openApp()
    expect(screen.queryByRole('button', { name: 'Noam' })).toBeNull() // home keeps its own name only in storage
    expect(chip('My home').getAttribute('aria-pressed')).toBe('false') // a one-tap destination, not a friend
    await user.selectOptions(select('From'), 'mine')
    await user.click(chip('Dana'))
    await user.selectOptions(select('To'), 'gym')
    await user.click(planBtn())
    await waitFor(() => expect(stopNames()).toEqual(['My home', 'Dana', 'Gym']))
    await user.click(screen.getByRole('button', { name: 'Edit trip' }))
    await user.selectOptions(select('From'), 'gym')
    await user.selectOptions(select('To'), 'mine')
    expect(select('To').value).toBe('mine')
  })

  it('lets you tick and untick a pickup', async () => {
    seed({ places: all() })
    const { user } = openApp()
    await user.click(chip('Dana'))
    await user.click(chip('Avi'))
    expect(chip('Avi').getAttribute('aria-pressed')).toBe('true')
    await user.click(chip('Dana'))
    expect(chip('Avi').getAttribute('aria-pressed')).toBe('true')
    expect(chip('Dana').getAttribute('aria-pressed')).toBe('false')
  })

  it('caps pickups at 8 and offers search when there are many places', async () => {
    const many: Place[] = Array.from({ length: 11 }, (_, i) => ({ id: 'p' + i, name: 'Friend ' + i, address: 'Street ' + i, lat: 32 + i / 100, lon: 34.8 }))
    seed({ places: many })
    const { user } = openApp()
    for (let i = 1; i <= 8; i++) await user.click(chip('Friend ' + i))
    expect(screen.getByText('Up to 8 pickups.')).toBeTruthy()
    expect(chip('Friend 9').disabled).toBe(true)
    expect(chip('Friend 1').disabled).toBe(false) // can still untick
    await user.type(screen.getByPlaceholderText('Search…'), 'friend 1')
    expect(screen.getAllByRole('button', { pressed: true }).length + screen.getAllByRole('button', { pressed: false }).length).toBe(2) // Friend 1 and Friend 10
  })

  it('clears the search after picking someone from it, so everyone shows again', async () => {
    const many: Place[] = Array.from({ length: 11 }, (_, i) => ({ id: 'p' + i, name: 'Friend ' + i, address: 'Street ' + i, lat: 32 + i / 100, lon: 34.8 }))
    seed({ places: many })
    const { user } = openApp()
    const search = screen.getByPlaceholderText('Search…') as HTMLInputElement
    await user.type(search, 'friend 7')
    await user.click(chip('Friend 7'))
    expect(search.value).toBe('')
    expect(chip('Friend 7').getAttribute('aria-pressed')).toBe('true')
    expect(chip('Friend 3')).toBeTruthy()
  })

  it('prefills the last trip, skipping places deleted since', () => {
    seed({ places: all(), trip: { startId: 'home', pickupIds: ['avi', 'deleted'], destId: 'gym' } })
    openApp()
    expect(select('From').value).toBe('home')
    expect(chip('Avi').getAttribute('aria-pressed')).toBe('true')
    expect(select('To').value).toBe('gym')
  })
})

describe('planning', () => {
  it('finds the optimal order (not nearest-first) and shows times, totals and the map', async () => {
    clockAt(NOW)
    seed({ places: all() })
    const net = fakeNet({ dur: roads })
    const { user } = openApp()
    await planHomeToGym(user)

    await screen.findByText(/^At .* by$/)
    expect(stopNames()).toEqual(['Home', 'Avi', 'Dana', 'Gym'])
    expect(stopTimes()).toEqual(['Now', '17:10', '17:20', '17:30'])
    expect(document.querySelector('.clock')?.textContent).toBe('17:30')
    expect(screen.getByText('30 min')).toBeTruthy()
    expect(screen.getByText('18.0 km')).toBeTruthy()
    expect(screen.getByText('Leaving now')).toBeTruthy()
    expect(screen.getByText('At Gym by')).toBeTruthy()
    expect(markers()).toEqual(['start', '1', '2', 'dest'])
    expect(net.count('/table/')).toBe(1)
    expect(net.count('/route/')).toBe(1)
    expect(stored<Trip>('lastTrip')).toEqual({ startId: 'home', pickupIds: ['dana', 'avi'], destId: 'gym', rules: [] })
    expect(stored<Plan>('activePlan')).toMatchObject({ step: 1, fromHere: false })
  })

  it('starts from the current location by default', async () => {
    clockAt(NOW)
    seed({ places: all() })
    fakeGps({ lat: 32.05, lon: 34.76 })
    fakeNet()
    const { user } = openApp()
    await user.click(chip('Noa'))
    await user.selectOptions(select('To'), 'gym')
    await user.click(planBtn())
    await screen.findByText(/^At .* by$/)
    expect(stopNames()).toEqual(['Start', 'Noa', 'Gym'])
    expect(screen.getAllByTestId('marker')[0].textContent).toBe('start@32.0500,34.7600')
  })

  it('shows progress while planning and blocks a second tap', async () => {
    seed({ places: all() })
    fakeNet({ hang: true })
    const { user } = openApp()
    await planHomeToGym(user, ['Dana'])
    expect(planBtn().textContent).toBe('Planning…')
    expect(planBtn().disabled).toBe(true)
  })

  it('falls back to a start place when location is denied, then plans on retry', async () => {
    seed({ places: all() })
    const gps = fakeGps()
    gps.deny()
    fakeNet()
    const { user } = openApp()
    await user.click(chip('Avi'))
    await user.selectOptions(select('To'), 'gym')
    await user.click(planBtn())
    expect((await screen.findByRole('alert')).textContent).toBe("Couldn't get your location. Pick a start place instead.")
    expect(select('From').value).toBe('home') // first place that isn't a pickup or the destination
    expect(planBtn().textContent).toBe('Try again')
    await user.click(planBtn())
    await screen.findByText(/^At .* by$/)
    expect(stopNames()).toEqual(['Home', 'Avi', 'Gym'])
  })

  it('explains a routing server outage and recovers on retry', async () => {
    seed({ places: all() })
    fakeNet({ fail: 'routing' })
    const { user } = openApp()
    await user.selectOptions(select('From'), 'noa')
    await user.selectOptions(select('To'), 'avi')
    await user.click(planBtn())
    expect((await screen.findByRole('alert')).textContent).toBe("The routing server didn't respond. Try again in a moment.")
    fakeNet()
    await user.click(planBtn())
    await screen.findByText(/^At .* by$/)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says when you are offline', async () => {
    seed({ places: all() })
    fakeNet({ fail: 'all' })
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    try {
      const { user } = openApp()
      await user.selectOptions(select('From'), 'dana')
      await user.selectOptions(select('To'), 'noa')
      await user.click(planBtn())
      expect((await screen.findByRole('alert')).textContent).toBe("You're offline. Planning needs a connection.")
    } finally {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
    }
  })

  it('names the two places with no road between them', async () => {
    seed({ places: all() })
    fakeNet({ dur: (a, b) => (idOf(a) === 'noa' || idOf(b) === 'noa' ? null : 300) })
    const { user } = openApp()
    await user.selectOptions(select('From'), 'avi')
    await user.click(chip('Noa'))
    await user.selectOptions(select('To'), 'home')
    await user.click(planBtn())
    expect((await screen.findByRole('alert')).textContent).toBe('No driving route between Avi and Noa.')
  })
})

describe('a smoother flow', () => {
  const toChips = () => within(screen.getByRole('group', { name: 'To' }))

  it('always has a search box, and the button says what is missing', async () => {
    seed({ places: [P.dana, P.gym] })
    const { user } = openApp()
    expect(screen.getByRole('searchbox')).toBeTruthy() // not only after 6 places
    expect(planBtn().textContent).toBe('Pick a destination')
    await user.click(chip('Dana'))
    await user.selectOptions(select('To'), 'gym')
    expect(planBtn().textContent).toBe('Plan · 1 friend')
  })

  it('offers the last destination as a one-tap chip', async () => {
    seed({ places: all() })
    fakeNet({ dur: roads })
    const { user } = openApp()
    expect(screen.queryByRole('group', { name: 'To' })).toBeNull()
    await planHomeToGym(user)
    await user.click(await screen.findByRole('button', { name: 'Edit trip' }))
    expect(toChips().getByRole('button', { name: 'Gym' }).getAttribute('aria-pressed')).toBe('true')
    await user.click(chip('Dana')) // untick, then change the destination with a tap
    await user.selectOptions(select('To'), 'noa')
    await user.click(toChips().getByRole('button', { name: 'Gym' }))
    expect(select('To').value).toBe('gym')
  })

  it('has no tab bar: a friends button opens Places, its arrow comes back, and + New friend opens the add form', async () => {
    seed({ places: all() })
    const { user } = openApp()
    expect(document.querySelector('nav')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Places' }))
    expect(screen.getByRole('heading', { name: 'Places' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Plan' })) // the arrow
    expect(screen.getByRole('heading', { name: 'Who are you picking up?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'New friend' }))
    expect(screen.getByRole('heading', { name: 'Add place' })).toBeTruthy()
  })

  it('the phone back gesture returns to the screen you came from', async () => {
    seed({ places: all() })
    fakeNet({ dur: roads })
    const { user } = openApp()
    await planHomeToGym(user)
    await screen.findByText(/^At .* by$/)
    act(() => history.back())
    await waitFor(() => expect(screen.getByRole('heading', { name: 'New trip' })).toBeTruthy()) // the form, with the trip on its banner
    await user.click(tab('Places'))
    act(() => history.back())
    await waitFor(() => expect(screen.getByRole('heading', { name: 'New trip' })).toBeTruthy())
  })
})

describe('after planning', () => {
  it('goes back to the form with the same choices, and the Plan tab returns to the result', async () => {
    seed({ places: all() })
    fakeNet({ dur: roads })
    const { user } = openApp()
    await planHomeToGym(user)
    await user.click(await screen.findByRole('button', { name: 'Edit trip' }))
    expect(select('From').value).toBe('home')
    expect(chip('Dana').getAttribute('aria-pressed')).toBe('true')
    expect(chip('Avi').getAttribute('aria-pressed')).toBe('true')
    await user.click(tab('Places'))
    await user.click(tab('Plan')) // the Plan tab is always the form; the running trip is one tap away on its banner
    expect(screen.getByRole('heading', { name: 'New trip' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Resume' }))
    await waitFor(() => expect(screen.getByText(/^At .* by$/)).toBeTruthy())
  })

  it('reopens on the result while the plan is fresh', async () => {
    clockAt(NOW)
    seed({ places: all() })
    fakeNet({ dur: roads })
    const { user, unmount } = openApp()
    await planHomeToGym(user)
    await screen.findByText(/^At .* by$/)
    unmount()
    openApp()
    expect(stopNames()).toEqual(['Home', 'Avi', 'Dana', 'Gym'])
  })
})

// Last: OSRM answers are cached per module, so this would hide the table call the planning tests count.
describe('trip rules', () => {
  async function addRule(user: ReturnType<typeof openApp>['user'], who: string, kind: string, whom?: string) {
    const row = screen.getByRole('button', { name: /^Order rules/ })
    if (row.getAttribute('aria-expanded') === 'false') await user.click(row)
    await user.selectOptions(select('Who'), who)
    await user.selectOptions(select('Rule'), kind)
    if (whom) await user.selectOptions(select('Whom'), whom)
    await user.click(screen.getByRole('button', { name: 'Add rule' }))
  }

  it('picks the fastest order that obeys the rules', async () => {
    clockAt(NOW)
    seed({ places: all() })
    fakeNet({ dur: roads })
    const { user } = openApp()
    await user.selectOptions(select('From'), 'home')
    await user.click(chip('Dana'))
    await user.click(chip('Avi'))
    await user.selectOptions(select('To'), 'gym')
    await addRule(user, 'avi', 'after', 'dana') // stored as Dana before Avi
    expect(screen.getByText('Dana before Avi')).toBeTruthy()
    await user.click(planBtn())
    await screen.findByText(/^At .* by$/)
    expect(stopNames()).toEqual(['Home', 'Dana', 'Avi', 'Gym']) // slower than Avi first, but obeys the rule
    expect(stored<Trip>('lastTrip')?.rules).toEqual([{ kind: 'before', a: 'dana', b: 'avi' }])
  })

  it('says so when the rules contradict, and drops rules about someone no longer picked up', async () => {
    seed({ places: all() })
    fakeNet({ dur: roads })
    const { user } = openApp()
    await user.selectOptions(select('From'), 'home')
    await user.click(chip('Dana'))
    await user.click(chip('Avi'))
    await user.click(chip('Noa'))
    await user.selectOptions(select('To'), 'gym')
    await addRule(user, 'dana', 'first')
    await addRule(user, 'avi', 'first')
    await user.click(planBtn())
    expect((await screen.findByRole('alert')).textContent).toBe('No pickup order fits all these rules. Remove one and try again.')
    await user.click(screen.getByRole('button', { name: 'Remove rule: Avi first' }))
    expect(screen.queryByText('Avi first')).toBeNull()
    await user.click(chip('Dana'))
    expect(screen.queryByText('Dana first')).toBeNull()
  })
})
