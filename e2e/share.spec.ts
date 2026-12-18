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

test('the QR sheet drags from anywhere: a short drag springs back, a long drag, a flick or Close shuts it', async ({ page }) => {
  await seed(page, { places: [P.dana], home: mine })
  await tab(page, 'Places').click()
  const sheet = page.getByRole('dialog')
  const dragBy = async (dy: number, from = page.locator('.grab')) => {
    const box = (await from.boundingBox())!
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) await page.mouse.move(x, y + (dy * i) / 8)
    await page.waitForTimeout(150) // a slow pull: the finger stops before letting go
    await page.mouse.up()
  }

  // The sheet's top once it has stopped moving: it springs in, so wait for two readings to agree.
  const restingTop = async () => {
    let last = NaN
    await expect.poll(async () => {
      const prev = last
      last = Math.round((await sheet.boundingBox())!.y)
      await page.waitForTimeout(100)
      return last === prev
    }).toBe(true)
    return last
  }

  await page.getByRole('button', { name: 'Share' }).click()
  const top = await restingTop()
  expect(top).toBeLessThan(812 - 400) // risen fully into view
  await dragBy(40)
  expect(await restingTop()).toBe(top) // a short, slow pull springs back
  await dragBy(220)
  await expect(sheet).toBeHidden()

  // Pulled up, it gives a little and no more, with sheet (not a gap) under it, then settles back.
  await page.getByRole('button', { name: 'Share' }).click()
  expect(await restingTop()).toBe(top)
  const box = (await page.locator('.grab').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y)
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width / 2, box.y - i * 40)
  expect(top - (await sheet.boundingBox())!.y).toBeLessThan(60)
  // Below the lifted sheet, its 100 px shadow in the sheet's colour fills the screen to the bottom: no gap.
  const gap = await sheet.evaluate((el) => {
    const css = getComputedStyle(el)
    const shadow = Number(css.boxShadow.match(/\) 0px (\d+)px/)?.[1] ?? 0) // "rgb(…) 0px 100px 0px 0px"
    return { below: innerHeight - el.getBoundingClientRect().bottom, shadow, same: css.boxShadow.startsWith(css.backgroundColor) }
  })
  expect(gap.below).toBeGreaterThan(0)
  expect(gap.below).toBeLessThan(gap.shadow)
  expect(gap.same).toBe(true)
  await page.mouse.up()
  expect(await restingTop()).toBe(top)
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toBeHidden()

  // Anywhere on the sheet drags it: the code in the middle, or even a button, which then isn't pressed.
  await page.evaluate(() => Object.assign(navigator, { share: async () => void ((window as unknown as { sent: boolean }).sent = true) }))
  await page.getByRole('button', { name: 'Share' }).click()
  await restingTop()
  await dragBy(260, sheet.getByRole('img', { name: 'QR' }))
  await expect(sheet).toBeHidden()
  await page.getByRole('button', { name: 'Share' }).click()
  await restingTop()
  await dragBy(260, page.getByRole('button', { name: 'Send link' }))
  await expect(sheet).toBeHidden()
  expect(await page.evaluate(() => (window as unknown as { sent?: boolean }).sent)).toBeUndefined()

  // A short flick throws it away: where it would land counts, not where the finger let go.
  await page.getByRole('button', { name: 'Share' }).click()
  await restingTop()
  // In the page, a move every 16 ms then letting go at once, as a finger does; Playwright's round trips would add gaps.
  await page.locator('.grab').evaluate(async (grab) => {
    const r = grab.getBoundingClientRect()
    const at = (type: string, dy: number) =>
      grab.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 + dy }))
    at('pointerdown', 0)
    for (let i = 1; i <= 6; i++) {
      await new Promise((ok) => setTimeout(ok, 16))
      at('pointermove', i * 10)
    }
    at('pointerup', 60)
  })
  await expect(sheet).toBeHidden()

  await page.getByRole('button', { name: 'Share' }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toBeHidden()
})
