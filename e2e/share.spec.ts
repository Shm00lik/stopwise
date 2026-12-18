// My home by QR code: the owner shares the link, a friend's phone opens it and adds the place.
import { expect, P, saved, seed, tab, test, type Place } from './fixtures'

const mine: Place = { id: 'noam-home', name: 'נועם', address: 'הרצל 12, רמת גן', lat: 32.08, lon: 34.81 }

test('share my home, then a friend opens the link and adds it', async ({ page }) => {
  // Catch the link the share sheet would send (it is the one in the QR code).
  await page.addInitScript(() => {
    Object.assign(navigator, { share: async ({ url }: { url: string }) => void ((window as unknown as { sent: string }).sent = url) })
  })
  await seed(page, { places: [P.dana], home: mine })
  await tab(page, 'Places').click()
  await expect(page.getByRole('button', { name: 'My home: נועם' })).toBeVisible()
  await page.getByRole('button', { name: 'Share' }).click()
  const sheet = page.getByRole('dialog', { name: "נועם's home" })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('img', { name: 'QR' })).toBeVisible()
  expect((await sheet.getByRole('img', { name: 'QR' }).boundingBox())!.width).toBeGreaterThan(180) // big enough to scan
  await sheet.getByRole('button', { name: 'Send link' }).click()
  const link = await page.evaluate(() => (window as unknown as { sent: string }).sent)
  expect(link).toMatch(/#add=[\w-]+$/)

  // The friend's phone: a fresh app with no places, opened by the camera.
  await seed(page, {})
  await page.goto(link)
  await expect(page.getByRole('heading', { name: 'Add נועם?' })).toBeVisible()
  await expect(page.locator('.leaflet-marker-icon')).toHaveCount(1)
  await page.getByRole('button', { name: 'Add to places' }).click()
  await expect(page.getByRole('status')).toContainText('נועם')
  await expect(page.locator('.place-row b')).toHaveText(['נועם'])
  expect(await saved<Place[]>(page, 'places')).toEqual([mine])
  expect(new URL(page.url()).hash).toBe('')

  await page.reload() // the link is used up: no second offer
  await expect(page.getByRole('heading', { name: 'Who are you picking up?' })).toBeVisible()
})
