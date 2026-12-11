import { chromium } from '../node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 1400 } })
page.setDefaultTimeout(45000)

await page.goto('https://malik-tube.vercel.app/#/')
await page.waitForTimeout(5000)
if (await page.locator('.tutorialSkip').count()) await page.click('.tutorialSkip')
await page.waitForTimeout(1000)
await page.goto('https://malik-tube.vercel.app/#/admin')
await page.waitForSelector('.pinPadKey')
for (const digit of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) {
  await page.locator('.pinPadKey', { hasText: new RegExp(`^${digit}$`) }).first().click()
}
await page.locator('.unlockButton').click()
await page.waitForSelector('.historyGrid, .deviceTable', { timeout: 30000 })
await page.waitForTimeout(4000)
// Click the server device with the most videos to see its grid.
const rows = page.locator('.deviceTable tr.selectable')
console.log('device rows:', await rows.count())
await rows.last().click()
await page.waitForTimeout(4000)
const cards = await page.locator('.historyCard').count()
console.log('history cards:', cards)
await page.locator('.adminCard').last().scrollIntoViewIfNeeded()
await page.screenshot({ path: 'admin-live-grid.png' })
await browser.close()
console.log('done')
