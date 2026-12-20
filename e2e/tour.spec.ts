import { expect, test, seed } from './fixtures'

test('a brand-new user gets the tour once, and can finish it into adding a place', async ({ page, browserName }) => {
  await seed(page, { tour: null })
  const card = page.getByRole('dialog')
  await expect(card).toContainText('Add the people you pick up')
  // Mobile WebKit has no mouse wheel, so a cancelable wheel event stands in there; Chromium also really scrolls.
  const scrolled = async () => {
    if (browserName === 'chromium') await page.mouse.wheel(0, 600)
    const prevented = await page.evaluate(() => { const e = new WheelEvent('wheel', { deltaY: 600, bubbles: true, cancelable: true }); document.querySelector('.tour')!.dispatchEvent(e); return e.defaultPrevented })
    return prevented ? await page.evaluate(() => scrollY) : -1
  }
  expect(await scrolled()).toBe(0) // the page under the tour can't be scrolled
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(card).toContainText('The fastest order')
  expect(await scrolled()).toBe(0)
  await page.getByRole('button', { name: 'Add my first place' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Add place' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
