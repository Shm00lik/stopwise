// Renders public/logo.svg to public/icon-192.png and icon-512.png with Playwright's Chromium.
// Run in Docker: docker compose run --rm icons
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const svg = readFileSync('public/logo.svg', 'utf8')
const browser = await chromium.launch()
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`)
  await page.screenshot({ path: `public/icon-${size}.png` })
  await page.close()
}
await browser.close()
