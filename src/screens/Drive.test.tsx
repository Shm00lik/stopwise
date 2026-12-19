// @vitest-environment jsdom
// Drive mode in the car: start, arrive at each stop (by GPS or by tapping Next), hand off to Waze, finish.
import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { openNav } from '../core/links'
import type { Plan } from '../core/store'
import { advanceClock, all, clockAt, fakeGps, openApp, P, seed, stored } from '../test/harness'

const NOW = new Date(2026, 11, 8, 17, 0).getTime()
const MIN = 60_000
const stop = ({ name, lat, lon }: { name: string; lat: number; lon: number }) => ({ name, lat, lon })
const AVI_PHONE = '050-123 4567'

/** Home → Avi (17:10) → Dana (17:20) → Gym (17:30), planned at 17:00. */
const plan = (over: Partial<Plan> = {}): Plan => ({
  stops: [stop(P.home), stop(P.avi), stop(P.dana), stop(P.gym)],
  legsS: [600, 600, 600],
  distM: 18000,
  geometry: [[32.08, 34.78], [32.11, 34.8]],
  leave: NOW,
  times: [NOW + 10 * MIN, NOW + 20 * MIN, NOW + 30 * MIN],
  step: 1,
  fromHere: false,
  ...over,
})

const heading = () => document.querySelector('h1.next')?.textContent
const progress = () => document.querySelector('.hero > p')?.textContent
const strip = () => [...document.querySelectorAll('.strip .mini')].map((e) => ['done', 'cur'].find((c) => e.classList.contains(c)) ?? '')
const eta = () => document.querySelector('.drive .eta b')?.textContent
const btn = (name: string | RegExp) => screen.getByRole('button', { name })
const saved = () => stored<Plan>('activePlan')
const times = () => saved()!.times.map((t) => new Date(t).toTimeString().slice(0, 5))

/** Open the app on the result screen and press Start driving. */
async function startDriving(at = NOW, over: Partial<Plan> = {}) {
  clockAt(new Date(NOW))
  seed({ places: all(), plan: plan(over) })
  const gps = fakeGps()
  const app = openApp()
  vi.setSystemTime(at)
  await app.user.click(btn('Start driving'))
  return { ...app, gps }
}

describe('starting', () => {
  it('switches to drive mode on the first pickup and hides the tab bar', async () => {
    await startDriving()
    expect(heading()).toBe('Avi')
    expect(progress()).toBe('Picking up')
    expect(eta()).toBe('17:10')
    expect(document.querySelector('nav.tabs')).toBeNull()
    expect(screen.getByText(/keep screen on/)).toBeTruthy()
    expect(saved()).toMatchObject({ driving: true, step: 1 })
  })

  it('moves every ETA to when you actually press Start', async () => {
    await startDriving(NOW + 5 * MIN)
    expect(eta()).toBe('17:15')
    expect(times()).toEqual(['17:15', '17:25', '17:35'])
  })

  it('keeps the screen awake while driving and lets go at the end', async () => {
    const release = vi.fn(async () => {})
    const request = vi.fn(async () => ({ release }))
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
    try {
      const { user } = await startDriving()
      expect(request).toHaveBeenCalledWith('screen')
      await user.click(btn('End trip'))
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End trip' }))
      expect(release).toHaveBeenCalled()
    } finally {
      Object.defineProperty(navigator, 'wakeLock', { value: undefined, configurable: true })
    }
  })
})

describe('moving through the stops by hand', () => {
  it('goes stop by stop with Next, then Done returns to planning and forgets the trip', async () => {
    const { user } = await startDriving()
    await user.click(btn(/^Picked up/))
    expect([heading(), progress()]).toEqual(['Dana', 'Picking up'])
    await user.click(btn(/^Picked up/))
    expect([heading(), progress()]).toEqual(['Gym', 'Destination'])
    expect(screen.queryByRole('button', { name: /^Picked up/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'End trip' })).toBeNull()
    await user.click(btn('Done'))
    expect(screen.getByRole('heading', { name: 'Who are you picking up?' })).toBeTruthy()
    expect(saved()).toBeNull()
  })

  it('marks passed stops and the current one in the progress strip', async () => {
    const { user } = await startDriving()
    await user.click(btn(/^Picked up/))
    expect(strip()).toEqual(['done', 'cur', ''])
  })

  it('re-times the rest of the trip from when you really reach a stop', async () => {
    const { user } = await startDriving()
    vi.setSystemTime(NOW + 15 * MIN) // reached Avi 5 minutes late
    await user.click(btn(/^Picked up/))
    expect(times()).toEqual(['17:15', '17:25', '17:35'])
    expect(eta()).toBe('17:25')
  })

  it('asks before ending the trip, and Keep driving carries on', async () => {
    const { user } = await startDriving()
    await user.click(btn('End trip'))
    await user.click(btn('Keep driving'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(saved()).toMatchObject({ driving: true, step: 1 })
  })

  it('ends the trip early from End trip', async () => {
    const { user, gps } = await startDriving()
    expect(gps.watching()).toBe(1)
    await user.click(btn('End trip'))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End trip' }))
    expect(screen.getByRole('heading', { name: 'Who are you picking up?' })).toBeTruthy()
    expect(saved()).toBeNull()
    expect(gps.watching()).toBe(0) // stops watching GPS
  })
})

describe('arriving by GPS', () => {
  it('moves on by itself within 100 m and says where you arrived', async () => {
    const { gps } = await startDriving()
    vi.setSystemTime(NOW + 12 * MIN)
    gps.move({ lat: P.avi.lat + 0.0005, lon: P.avi.lon }) // ~55 m away
    expect(screen.getByRole('status').textContent).toBe('Arrived at Avi')
    expect(heading()).toBe('Dana')
    expect(saved()!.step).toBe(2)
    expect(times()).toEqual(['17:12', '17:22', '17:32'])
  })

  it('ignores fixes that are too far or too vague', async () => {
    const { gps } = await startDriving()
    gps.move({ lat: P.avi.lat + 0.002, lon: P.avi.lon }) // ~220 m
    gps.move({ lat: P.avi.lat, lon: P.avi.lon }, 500) // right there, but ±500 m
    expect(heading()).toBe('Avi')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('waits a minute after arriving before it can arrive again (two friends in one building)', async () => {
    const { gps } = await startDriving()
    gps.move(P.avi)
    expect(heading()).toBe('Dana')
    vi.setSystemTime(NOW + 30_000)
    gps.move(P.dana) // 30 s later: ignored
    expect(heading()).toBe('Dana')
    advanceClock(31_000)
    gps.move(P.dana) // 61 s later: counts
    expect(heading()).toBe('Gym')
  })

  it('does nothing more at the destination', async () => {
    const { gps } = await startDriving()
    gps.move(P.avi)
    advanceClock(MIN + 1)
    gps.move(P.dana)
    advanceClock(MIN + 1)
    gps.move(P.gym)
    expect([heading(), progress()]).toEqual(['Gym', 'Destination'])
    expect(saved()!.step).toBe(3)
  })

  it('also counts a manual Next towards the one-minute wait', async () => {
    const { user, gps } = await startDriving()
    await user.click(btn(/^Picked up/))
    gps.move(P.dana)
    expect(heading()).toBe('Dana')
  })
})

describe('handing off to navigation apps', () => {
  it('opens Waze or Google Maps to the current stop', async () => {
    const { user } = await startDriving()
    const row = document.querySelector('.drive .row') as HTMLElement
    await user.click(within(row).getByRole('button', { name: 'Waze' }))
    expect(openNav).toHaveBeenLastCalledWith('https://waze.com/ul?ll=32.1,34.79&navigate=yes')
    await user.click(within(row).getByRole('button', { name: 'Google Maps' }))
    expect(openNav).toHaveBeenLastCalledWith('https://www.google.com/maps/dir/?api=1&destination=32.1,34.79&travelmode=driving')
    expect(saved()!.navApp).toBe('gmaps')
  })

  it('reopens the last app you used for the next stop on arrival', async () => {
    const { user, gps } = await startDriving()
    await user.click(btn('Waze'))
    gps.move(P.avi)
    expect(openNav).toHaveBeenLastCalledWith('https://waze.com/ul?ll=32.09,34.78&navigate=yes') // Dana
  })

  it("doesn't open anything on a manual Next", async () => {
    const { user } = await startDriving()
    await user.click(btn('Waze'))
    vi.mocked(openNav).mockClear()
    await user.click(btn(/^Picked up/))
    expect(openNav).not.toHaveBeenCalled()
  })
})

describe('calling the friend', () => {
  const withPhone = { stops: [stop(P.home), { ...stop(P.avi), phone: AVI_PHONE }, stop(P.dana), { ...stop(P.gym), phone: '03-1234567' }] }
  const ask = () => screen.queryByRole('dialog')
  const callLinks = () => [...document.querySelectorAll('a[href^="tel:"]')].map((a) => a.getAttribute('href'))

  it('shows a call button only for a stop that has a number, never at the destination', async () => {
    const { user } = await startDriving(NOW, withPhone)
    expect(screen.getByRole('link', { name: 'Call Avi' }).getAttribute('href')).toBe('tel:0501234567')
    await user.click(btn(/^Picked up/))
    expect(callLinks()).toEqual([]) // Dana has none
    await user.click(btn(/^Picked up/))
    expect(callLinks()).toEqual([]) // the gym has one, but it's the destination
  })

  it('on arrival asks to call instead of moving on, and ignores more fixes while it asks', async () => {
    const { user, gps } = await startDriving(NOW, withPhone)
    await user.click(btn('Waze'))
    vi.mocked(openNav).mockClear()
    gps.move(P.avi)
    expect(within(ask()!).getByText('Arrived at Avi')).toBeTruthy()
    expect(within(ask()!).getByRole('heading', { name: 'Call Avi?' })).toBeTruthy()
    expect(heading()).toBe('Avi')
    expect(saved()!.step).toBe(1)
    expect(openNav).not.toHaveBeenCalled()
    advanceClock(2 * MIN)
    gps.move(P.avi)
    expect(saved()!.step).toBe(1)
  })

  it("moves on and opens navigation when you choose not to call", async () => {
    const { user, gps } = await startDriving(NOW, withPhone)
    await user.click(btn('Waze'))
    gps.move(P.avi)
    await user.click(within(ask()!).getByRole('button', { name: "Don't call · next stop" }))
    expect(ask()).toBeNull()
    expect(heading()).toBe('Dana')
    expect(openNav).toHaveBeenLastCalledWith('https://waze.com/ul?ll=32.09,34.78&navigate=yes')
  })

  it('moves on when you call, and opens navigation once you are back in Stopwise', async () => {
    const { user, gps } = await startDriving(NOW, withPhone)
    await user.click(btn('Waze'))
    vi.mocked(openNav).mockClear()
    gps.move(P.avi)
    const call = within(ask()!).getByRole('link', { name: 'Call Avi' })
    expect(call.getAttribute('href')).toBe('tel:0501234567')
    await user.click(call)
    expect(ask()).toBeNull()
    expect(heading()).toBe('Dana')
    expect(openNav).not.toHaveBeenCalled() // the phone app is on screen now
    document.dispatchEvent(new Event('visibilitychange'))
    expect(openNav).toHaveBeenLastCalledWith('https://waze.com/ul?ll=32.09,34.78&navigate=yes')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(openNav).toHaveBeenCalledTimes(1) // only once
  })

  it('still moves on by itself at a stop without a number', async () => {
    const { user, gps } = await startDriving(NOW, withPhone)
    await user.click(btn(/^Picked up/))
    advanceClock(MIN + 1)
    gps.move(P.dana)
    expect(ask()).toBeNull()
    expect(heading()).toBe('Gym')
  })
})

describe('reopening the app', () => {
  it('resumes drive mode at the same stop after iOS closed it', () => {
    clockAt(new Date(NOW + 15 * MIN))
    seed({ places: all(), plan: plan({ driving: true, step: 2 }) })
    fakeGps()
    openApp()
    expect([heading(), progress()]).toEqual(['Dana', 'Picking up'])
  })

  it('shows the result, not drive mode, for a plan that was never started', () => {
    clockAt(new Date(NOW + 15 * MIN))
    seed({ places: all(), plan: plan() })
    openApp()
    expect(screen.getByText(/^At .* by$/)).toBeTruthy()
  })

  it('names a current-location start in the language shown now, not the one it was planned in', () => {
    clockAt(new Date(NOW))
    seed({ places: all(), plan: plan({ fromHere: true, stops: [{ name: 'נקודת יציאה', lat: 32.05, lon: 34.76 }, stop(P.avi), stop(P.dana), stop(P.gym)] }) })
    openApp()
    expect(document.querySelector('.stops .sname')?.textContent).toBe('Start')
  })

  it('keeps the result times leaving now: they move forward with the clock', async () => {
    clockAt(new Date(NOW + 15 * MIN)) // planned at 17:00, still looking at it at 17:15
    seed({ places: all(), plan: plan() })
    openApp()
    const shown = () => [...document.querySelectorAll('.stops time')].map((e) => e.textContent)
    expect(shown()).toEqual(['Now', '17:25', '17:35', '17:45'])
    expect(document.querySelector('.head .clock')?.textContent).toBe('17:45')
  })

  it("drops yesterday's plan (older than 12 hours) and opens the form", () => {
    clockAt(new Date(NOW + 13 * 60 * MIN))
    seed({ places: all(), plan: plan({ driving: true }) })
    openApp()
    expect(screen.getByRole('heading', { name: 'Who are you picking up?' })).toBeTruthy()
  })

  it('keeps drive mode working after the places it came from are deleted', () => {
    clockAt(new Date(NOW))
    seed({ places: [], plan: plan({ driving: true }) })
    fakeGps()
    openApp()
    expect(heading()).toBe('Avi')
  })
})

describe('in Hebrew', () => {
  it('drives right-to-left with Hebrew labels', async () => {
    clockAt(new Date(NOW))
    seed({ places: all(), plan: plan({ driving: true }), lang: 'he' })
    fakeGps()
    const { user } = openApp()
    expect(document.documentElement.dir).toBe('rtl')
    expect(progress()).toBe('אוספים את')
    await user.click(btn(/^אספנו את/))
    await user.click(btn(/^אספנו את/))
    expect(progress()).toBe('יעד')
    expect(btn('סיום')).toBeTruthy()
  })
})
