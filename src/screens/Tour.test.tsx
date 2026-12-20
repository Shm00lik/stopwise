// @vitest-environment jsdom
// The first-run tour: shown once to a brand-new user, short, skippable, replayable.
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeNet, openApp, P, seed, stored } from '../test/harness'

const dialog = () => screen.queryByRole('dialog')
const stepTitle = () => dialog()?.getAttribute('aria-label')

describe('first-run tour', () => {
  it('starts for a brand-new user, walks Places → Plan → Result in three taps, and ends on the add-place form', async () => {
    seed({ tour: true })
    fakeNet()
    const { user } = openApp()
    expect(stepTitle()).toBe('Add the people you pick up')
    expect(screen.getByRole('heading', { name: 'Places' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(stepTitle()).toBe('Then plan in two taps')
    expect(screen.getByRole('heading', { name: 'Who are you picking up?' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(stepTitle()).toBe('The fastest order, exactly')
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull() // the last card ends the tour with its own button
    expect(document.querySelector('.stops')).toBeTruthy() // an example trip on the real Result screen
    expect(stored('activePlan')).toBeNull() // and it is never saved

    await user.click(screen.getByRole('button', { name: 'Add my first place' }))
    expect(dialog()).toBeNull()
    expect(screen.getByRole('heading', { name: 'Add place' })).toBeTruthy()
    expect(localStorage.getItem('stopwise.tour')).toBe('1')
  })

  it('can be skipped at any step, and then never comes back', async () => {
    seed({ tour: true })
    const { user, unmount } = openApp()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(dialog()).toBeNull()
    expect(screen.getByRole('heading', { name: 'Places' })).toBeTruthy() // back where the app would have opened
    unmount()
    openApp()
    expect(dialog()).toBeNull()
  })

  it('locks page scrolling while it is up and lets go when it ends', async () => {
    seed({ tour: true })
    const { user } = openApp()
    const lock = () => document.documentElement.classList.contains('tour-lock')
    expect(lock()).toBe(true)
    for (const type of ['wheel', 'touchmove']) expect(fireEvent(dialog()!, new Event(type, { bubbles: true, cancelable: true }))).toBe(false) // false = preventDefault was called
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(lock()).toBe(false)
  })

  it('Escape skips it', async () => {
    seed({ tour: true })
    const { user } = openApp()
    await user.keyboard('{Escape}')
    expect(dialog()).toBeNull()
    expect(localStorage.getItem('stopwise.tour')).toBe('1')
  })

  it('does not interrupt someone who already has places', () => {
    seed({ tour: true, places: [P.dana] })
    openApp()
    expect(dialog()).toBeNull()
  })

  it('is replayed from the ? button, ends with Got it, and returns to the screen you were on', async () => {
    seed({ places: [P.dana, P.avi] })
    fakeNet()
    const { user } = openApp()
    await user.click(screen.getByRole('button', { name: 'Places' })) // the tab
    await user.click(screen.getByRole('button', { name: 'Show the tour' }))
    expect(stepTitle()).toBe('Add the people you pick up')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Got it' }))
    expect(dialog()).toBeNull()
    expect(screen.getByRole('heading', { name: 'Places' })).toBeTruthy()
    expect(stored('places')).toHaveLength(2) // nothing of the tour's example was saved
  })

  it('speaks Hebrew', () => {
    seed({ tour: true, lang: 'he' })
    openApp()
    expect(stepTitle()).toBe('הוסיפו את מי שאוספים')
    expect(screen.getByRole('button', { name: 'הבא' })).toBeTruthy()
  })
})
