// Runs in the playwright container (docker compose run --rm pwa-check) against the preview container.
// Checks that the service worker installs and the app shell opens offline.
import { chromium } from 'playwright'

// Shares the preview container's network, so localhost (a secure origin, needed for service workers) is the app.
const url = 'http://localhost:4173/'
const browser = await chromium.launch()
const ctx = await browser.newContext()
const page = await ctx.newPage()
await page.goto(url)
const sw = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state)
console.log('service worker:', sw)
await ctx.setOffline(true)
await page.reload()
const text = await page.textContent('body')
console.log('offline shell loads:', /Places|מקומות/.test(text ?? ''))
await browser.close()
if (!['activating', 'activated'].includes(sw ?? '') ||!/Places|מקומות/.test(text ?? '')) process.exit(1)
