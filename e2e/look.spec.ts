// Language, theme and phone layout: what the owner sees, in both languages and both themes.
import { all, cta, expect, seed, tab, test } from './fixtures'

test('Hebrew is right-to-left everywhere and stays chosen after reopening', async ({ page }) => {
  await seed(page, { places: all() })
  await tab(page, 'Places').click()
  await page.getByRole('button', { name: 'עברית' }).click()
  await expect(page.getByRole('heading', { name: 'מקומות' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'תכנון' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'he')
})

test('dark by default; light mode sticks after reopening', async ({ page }) => {
  await seed(page, { places: all() })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(0, 0, 0)')
  await tab(page, 'Places').click()
  await page.getByRole('switch', { name: 'Dark mode' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(242, 242, 247)')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f2f2f7')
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
    await page.getByRole('button', { name: lang === 'he' ? 'סיום הנסיעה' : 'End trip' }).click()
    await tab(page, lang === 'he' ? 'מקומות' : 'Places').click()
    await check('places')
    await page.locator('.place-row .cell').first().click()
    await check('place editor')
  })
}

test('the result map is a card below the top edge, and a swipe on it scrolls the page', async ({ page }) => {
  await seed(page, { places: all(), lastTrip: { startId: 'home', pickupIds: ['dana', 'avi'], destId: 'gym' } })
  await cta(page).click()
  const map = page.locator('.leaflet-container')
  await expect(map).toBeVisible()
  expect((await map.boundingBox())!.y).toBeGreaterThan(0)
  // touch-action decides who gets a one-finger swipe: 'none' means the map pans and the page doesn't scroll.
  expect(await map.evaluate((e) => getComputedStyle(e).touchAction)).not.toBe('none')

  // The place editor still pans, so the pin can be moved to the house.
  await tab(page, 'Places').click()
  await page.locator('.place-row .cell').first().click()
  expect(await page.locator('.leaflet-container').evaluate((e) => getComputedStyle(e).touchAction)).toBe('none')
})
