// Language and phone layout: what the owner sees, in both languages.
import { all, cta, expect, seed, tab, test } from './fixtures'

test('Hebrew is right-to-left everywhere and stays chosen after reopening', async ({ page }) => {
  await seed(page, { places: all() })
  await tab(page, 'Places').click()
  await page.getByRole('button', { name: 'עברית' }).click()
  await expect(page.getByRole('heading', { name: 'מקומות' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'את מי אוספים?' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'he')
})

for (const lang of ['en', 'he'] as const) {
  test(`fits the phone screen in ${lang}: no sideways scrolling, no zoom-on-focus inputs, buttons reachable`, async ({ page }) => {
    await seed(page, { places: all(), lang, lastTrip: { startId: 'home', pickupIds: ['dana', 'avi'], destId: 'gym' } })
    const check = async (screen: string) => {
      const r = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        smallInputs: [...document.querySelectorAll('input:not([type=file]):not([type=checkbox]), select')]
          .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).length,
      }))
      expect(r.overflow, `${screen} scrolls sideways`).toBeLessThanOrEqual(0)
      expect(r.smallInputs, `${screen} has inputs iOS would zoom into`).toBe(0)
    }
    await check('plan')
    // The main action sits above the tab bar, not hidden behind it.
    const btn = (await cta(page).boundingBox())!
    const bar = (await page.locator('nav.tabs').boundingBox())!
    expect(btn.y + btn.height).toBeLessThanOrEqual(bar.y)
    await cta(page).click()
    await expect(page.locator('.clock')).toBeVisible()
    await check('result')
    await page.locator('.cta button').click()
    await check('drive')
    const end = lang === 'he' ? 'סיום הנסיעה' : 'End trip'
    await page.getByRole('button', { name: end }).click() // the ✕ asks first
    await page.getByRole('dialog').getByRole('button', { name: end }).click()
    await tab(page, lang === 'he' ? 'מקומות' : 'Places').click()
    await check('places')
    await page.locator('.place-row .cell').first().click()
    await check('place editor')
  })
}

test('the result map is a card below the top edge, and one finger pans it', async ({ page }) => {
  await seed(page, { places: all(), lastTrip: { startId: 'home', pickupIds: ['dana', 'avi'], destId: 'gym' } })
  await cta(page).click()
  const map = page.locator('.leaflet-container')
  await expect(map).toBeVisible()
  expect((await map.boundingBox())!.y).toBeGreaterThan(0)
  // touch-action 'none' means a one-finger swipe pans the map instead of scrolling the page (owner, 2026-12-11).
  expect(await map.evaluate((e) => getComputedStyle(e).touchAction)).toBe('none')
})

test('a panned result map keeps its view when the page changes height, as when iOS hides the address bar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 }) // tall enough that the 30dvh card is above its minimum height
  await seed(page, { places: all(), lastTrip: { startId: 'home', pickupIds: ['dana', 'avi'], destId: 'gym' } })
  await cta(page).click()
  const map = page.locator('.leaflet-container')
  await expect(map).toBeVisible()
  // A long trip's page scrolls; Playwright's WebKit zooms out on a resize when a page only just fits the screen, so make it scroll.
  await page.addStyleTag({ content: 'main { min-block-size: calc(100dvh + 120px); }' })
  await page.waitForTimeout(500) // let the first fit settle
  // Where the first marker sits, measured from the map's centre: kept if the view is kept, reset by a refit.
  const offset = () =>
    page.evaluate(() => {
      const m = document.querySelector('.leaflet-container')!.getBoundingClientRect()
      const k = document.querySelector('.mk')!.getBoundingClientRect()
      return [k.x + k.width / 2 - (m.x + m.width / 2), k.y + k.height / 2 - (m.y + m.height / 2)]
    })
  const fitted = await offset()
  const box = (await map.boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y + 40, { steps: 8 })
  await page.mouse.up()
  const panned = await offset()

  await page.setViewportSize({ width: 390, height: 780 }) // the card shrinks by 36px
  await page.waitForTimeout(500)
  const after = await offset()
  // Kept near where the finger left it (Leaflet's resize pan drifts a few px), not snapped back to the first fit.
  expect(Math.hypot(after[0] - panned[0], after[1] - panned[1])).toBeLessThan(30)
  expect(Math.hypot(after[0] - fitted[0], after[1] - fitted[1])).toBeGreaterThan(40)
})

test('tapping a stop on the result map shows its name', async ({ page }) => {
  await seed(page, { places: all(), lastTrip: { startId: 'home', pickupIds: ['dana', 'avi'], destId: 'gym' } })
  await cta(page).click()
  const popup = page.locator('.leaflet-popup-content')
  await page.locator('.mk', { hasText: /^A$/ }).click()
  await expect(popup).toHaveText(['Avi'])
  await page.locator('.mk.dest').click()
  await expect(popup).toHaveText(['Gym']) // one bubble at a time: Avi's closes
})
