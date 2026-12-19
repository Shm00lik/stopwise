import { expect, test, seed } from './fixtures'

test('a brand-new user gets the tour once, and can finish it into adding a place', async ({ page }) => {
  await seed(page, { tour: null })
  const card = page.getByRole('dialog')
  await expect(card).toContainText('Add the people you pick up')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(card).toContainText('The fastest order')
  await page.getByRole('button', { name: 'Add my first place' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Add place' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
