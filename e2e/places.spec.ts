// First run and managing places, in a real browser with the real Leaflet map.
import { all, expect, P, saved, seed, tab, test, type Place } from './fixtures'

test('first run: add friends by searching, fix a pin on the map, and they are still there tomorrow', async ({ page, fakes }) => {
  fakes.search = (q) =>
    q.includes('הרצל')
      ? [{ street: 'הרצל', city: 'כפר יונה', lat: 32.3166, lon: 34.9358 }]
      : [{ name: 'Gym', street: 'Yarkon', housenumber: '300', city: 'Tel Aviv', lat: 32.11, lon: 34.8 }]
  await seed(page, {})
  await expect(page.getByRole('heading', { name: 'Places' })).toBeVisible()
  await expect(page.getByText(/No places yet/)).toBeVisible()

  // A friend whose house number OpenStreetMap doesn't know.
  await page.getByRole('button', { name: 'Add place' }).last().click()
  await page.getByPlaceholder('e.g. Dana').fill('Yael')
  await page.getByPlaceholder('Street, number, city').pressSequentially('הרצל 8, כפר יונה', { delay: 20 })
  const hit = page.getByRole('button', { name: /הרצל, כפר יונה/ })
  await expect(hit.getByText('street')).toBeVisible()
  await hit.click()
  await expect(page.getByText(/House number 8 isn't on the map/)).toBeVisible()
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await expect(page.locator('.leaflet-marker-icon')).toHaveCount(1)

  // Tap the map next to the pin: the pin moves there.
  const before = await page.locator('.leaflet-marker-icon').boundingBox()
  await page.locator('.leaflet-container').scrollIntoViewIfNeeded() // scroll down to the map, as you would on the phone
  const map = (await page.locator('.leaflet-container').boundingBox())!
  await page.touchscreen.tap(map.x + map.width / 2 + 60, map.y + map.height / 2 - 60) // a finger, like on the phone; above the floating tab bar
  await expect.poll(async () => (await page.locator('.leaflet-marker-icon').boundingBox())?.x).not.toBe(before?.x)
  await page.getByRole('button', { name: 'Save' }).click()

  // A place with a known address.
  await page.getByRole('button', { name: 'Add place' }).first().click()
  await page.getByPlaceholder('e.g. Dana').fill('Gym')
  await page.getByPlaceholder('Street, number, city').pressSequentially('Yarkon 300', { delay: 20 })
  await page.getByRole('button', { name: /Yarkon 300/ }).click()
  await page.getByRole('button', { name: 'Save' }).click()

  await expect(page.locator('.place-row b')).toHaveText(['Yael', 'Gym'])
  await expect(page.getByText('הרצל 8, כפר יונה')).toBeVisible()
  const places = await saved<Place[]>(page, 'places')
  expect(places[0].address).toBe('הרצל 8, כפר יונה')
  expect(places[0].lat).not.toBe(32.3166) // moved by the tap
  expect(Object.keys(places[0]).sort()).toEqual(['address', 'id', 'lat', 'lon', 'name'])
  // Search waited for typing to pause: one request per address, not one per letter.
  expect(fakes.requests.filter((u) => u.includes('photon')).length).toBeLessThanOrEqual(3)

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Who are you picking up?' })).toBeVisible() // with places saved, the app opens on Plan
  await tab(page, 'Places').click()
  await expect(page.locator('.place-row b')).toHaveText(['Yael', 'Gym'])
})

test('edit, reorder, search and delete places', async ({ page }) => {
  await seed(page, { places: all() })
  await tab(page, 'Places').click()
  await page.getByRole('button', { name: 'Move Gym up' }).click()
  await expect(page.locator('.place-row b')).toHaveText(['Home', 'Dana', 'Avi', 'Gym', 'Noa'])

  await page.getByRole('button', { name: /^Dana/ }).click()
  await page.getByPlaceholder('e.g. Dana').fill('Dana K')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.place-row b').nth(1)).toHaveText('Dana K')

  await page.getByPlaceholder('Search…').fill('ramat')
  await expect(page.locator('.place-row b')).toHaveText(['Avi'])
  await page.getByPlaceholder('Search…').fill('')

  await page.getByRole('button', { name: /^Noa/ }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete Noa' }).click()
  await expect(page.locator('.place-row b')).toHaveText(['Home', 'Dana K', 'Avi', 'Gym'])
  expect((await saved<Place[]>(page, 'places')).map((p) => p.id)).toEqual(['home', 'dana', 'avi', 'gym'])
})

test('back up to a file and restore from it', async ({ page, browserName }) => {
  await seed(page, { places: [P.home, P.gym] })
  await tab(page, 'Places').click()

  if (browserName === 'chromium') {
    // Without a share sheet the export downloads a file.
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export' }).click()
    const file = await download
    expect(file.suggestedFilename()).toBe('stopwise-places.json')
  }

  page.once('dialog', (d) => {
    expect(d.message()).toBe('Replace your 2 saved places with the 3 in this file?')
    d.accept()
  })
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, places: [P.dana, P.avi, P.noa] })),
  })
  await expect(page.locator('.place-row b')).toHaveText(['Dana', 'Avi', 'Noa'])

  page.once('dialog', (d) => {
    expect(d.message()).toBe("That file isn't a Stopwise export. Nothing was changed.")
    d.accept()
  })
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') })
  await expect(page.locator('.place-row b')).toHaveText(['Dana', 'Avi', 'Noa'])
})
