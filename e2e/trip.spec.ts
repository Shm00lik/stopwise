// The core journey: plan a pickup run, drive it with GPS, hand off to Waze, survive iOS closing the app.
import { all, cta, expect, P, saved, seed, tab, test } from './fixtures'

const FIVE_PM = new Date('2026-12-08T17:00:00+02:00')

test('plan the optimal pickup order and drive it to the end', async ({ page, context }) => {
  await page.clock.setFixedTime(FIVE_PM)
  await seed(page, { places: all() })

  await page.getByRole('combobox', { name: 'From' }).selectOption('home')
  await page.getByRole('button', { name: 'Dana', exact: true }).click()
  await page.getByRole('button', { name: 'Avi', exact: true }).click()
  await page.getByRole('combobox', { name: 'To' }).selectOption('gym')
  await cta(page).click()

  // Result: Avi before Dana even though Dana is nearer, with times and the route on the map.
  await expect(page.locator('.stops .sname')).toHaveText(['Home', 'Avi', 'Dana', 'Gym'])
  await expect(page.locator('.stops time')).toHaveText(['Now', '17:10', '17:20', '17:30'])
  await expect(page.locator('.clock')).toHaveText('17:30')
  await expect(page.getByText('30 min')).toBeVisible()
  await expect(page.locator('.leaflet-marker-icon')).toHaveCount(4)
  await expect(page.locator('.mk')).toHaveText(['', 'A', 'D', ''])
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(2) // route line + its casing

  await page.getByRole('button', { name: 'Start driving' }).click()
  await expect(page.locator('nav.tabs')).toHaveCount(0)
  await expect(page.locator('h1.next')).toHaveText('Avi')
  await expect(page.locator('.hero > p').first()).toHaveText('Picking up')

  // GPS reaches Avi: drive mode moves on by itself.
  await context.setGeolocation({ latitude: P.avi.lat, longitude: P.avi.lon, accuracy: 10 })
  await expect(page.getByRole('status')).toHaveText('Arrived at Avi')
  await expect(page.locator('h1.next')).toHaveText('Dana')

  await page.getByRole('button', { name: /^Picked up/ }).click()
  await expect(page.locator('.hero > p').first()).toHaveText('Destination')
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('heading', { name: 'Who are you picking up?' })).toBeVisible()
  expect(await saved(page, 'activePlan')).toBeNull()
})

test('hand off to Waze, come back after iOS closed the app, and carry on at the same stop', async ({ page }) => {
  await seed(page, { places: all(), lastTrip: { startId: 'home', pickupIds: ['dana', 'avi'], destId: 'gym' } })
  await cta(page).click() // last trip is prefilled
  await page.getByRole('button', { name: 'Start driving' }).click()
  await page.getByRole('button', { name: /^Picked up/ }).click()
  await expect(page.locator('h1.next')).toHaveText('Dana')

  await page.locator('.drive .row').getByRole('button', { name: 'Waze' }).click()
  await page.waitForURL('https://waze.com/ul?ll=32.09,34.78&navigate=yes')

  await page.goBack() // the app starts from scratch, like iOS reopening a killed PWA
  await expect(page.locator('h1.next')).toHaveText('Dana')
  await expect(page.locator('.hero > p').first()).toHaveText('Picking up')
  expect((await saved<{ navApp: string }>(page, 'activePlan')).navApp).toBe('waze')
})

test('open the whole route in Google Maps from the result', async ({ page }) => {
  await seed(page, { places: all(), lastTrip: { startId: 'home', pickupIds: ['dana', 'avi'], destId: 'gym' } })
  await cta(page).click()
  await page.getByRole('button', { name: 'Whole route in Google Maps' }).click()
  await page.waitForURL(/google\.com\/maps\/dir/)
  const url = new URL(page.url())
  expect(url.searchParams.get('origin')).toBe('32.08,34.78')
  expect(url.searchParams.get('waypoints')).toBe('32.1,34.79|32.09,34.78')
  expect(url.searchParams.get('destination')).toBe('32.11,34.8')
})

test('plan from the current location', async ({ page }) => {
  await seed(page, { places: all() })
  await page.getByRole('button', { name: 'Noa', exact: true }).click()
  await page.getByRole('combobox', { name: 'To' }).selectOption('gym')
  await cta(page).click()
  await expect(page.locator('.stops .sname')).toHaveText(['Start', 'Noa', 'Gym'])
})

test('a routing outage explains itself and planning works again on retry', async ({ page, fakes }) => {
  await seed(page, { places: all(), lastTrip: { startId: 'home', pickupIds: ['avi'], destId: 'gym' } })
  fakes.routingDown = true
  await cta(page).click()
  await expect(page.getByRole('alert')).toHaveText("The routing server didn't respond. Try again in a moment.")
  await expect(cta(page)).toHaveText('Try again')
  fakes.routingDown = false
  await cta(page).click()
  await expect(page.locator('.stops .sname')).toHaveText(['Home', 'Avi', 'Gym'])
})

test('without location permission it asks for a start place instead', async ({ page, context }) => {
  await context.clearPermissions()
  await seed(page, { places: all() })
  await page.getByRole('button', { name: 'Avi', exact: true }).click()
  await page.getByRole('combobox', { name: 'To' }).selectOption('gym')
  await cta(page).click()
  await expect(page.getByRole('alert')).toHaveText("Couldn't get your location. Pick a start place instead.", { timeout: 15_000 })
  await expect(page.getByRole('combobox', { name: 'From' })).toHaveValue('home')
  await cta(page).click()
  await expect(page.locator('.stops .sname')).toHaveText(['Home', 'Avi', 'Gym'])
})

test('the Plan tab goes back to the planned trip', async ({ page }) => {
  await seed(page, { places: all(), lastTrip: { startId: 'home', pickupIds: ['avi'], destId: 'gym' } })
  await cta(page).click()
  await expect(page.getByText(/^At .* by$/)).toBeVisible()
  await tab(page, 'Places').click()
  await tab(page, 'Plan').click()
  await expect(page.locator('.stops .sname')).toHaveText(['Home', 'Avi', 'Gym'])
})

test('a trip rule overrides the fastest order and is remembered for next time', async ({ page }) => {
  await seed(page, { places: all(), lastTrip: { startId: 'home', pickupIds: ['dana', 'avi'], destId: 'gym' } })
  const rules = page.getByRole('group', { name: 'Rules' })
  await rules.getByRole('combobox', { name: 'Who' }).selectOption('dana')
  await rules.getByRole('combobox', { name: 'Rule' }).selectOption('first')
  await rules.getByRole('button', { name: 'Add rule' }).click()
  await expect(rules.getByText('Dana first')).toBeVisible()
  await cta(page).click()

  // Avi → Dana is faster, but Dana must be first.
  await expect(page.locator('.stops .sname')).toHaveText(['Home', 'Dana', 'Avi', 'Gym'])
  await page.reload()
  await page.getByRole('button', { name: 'Edit trip' }).click()
  await expect(page.getByRole('group', { name: 'Rules' }).getByText('Dana first')).toBeVisible()
})
