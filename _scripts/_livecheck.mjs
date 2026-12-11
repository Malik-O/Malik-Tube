import { chromium } from '../node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } })
page.setDefaultTimeout(40000)

// Fresh profile shows the onboarding overlay first; skip it.
await page.goto('https://malik-tube.vercel.app/#/')
await page.waitForTimeout(5000)
if (await page.locator('.tutorialSkip').count()) await page.click('.tutorialSkip')

await page.goto('https://malik-tube.vercel.app/#/admin')
await page.waitForSelector('.pinPadKey')
for (const digit of '123456789') {
  await page.locator('.pinPadKey').filter({ hasText: new RegExp(`^${digit}$`) }).first().click()
}
await page.locator('.unlockButton').click()
// The dashboard's history filter only exists after unlock.
await page.waitForSelector('.historyFilter')
console.log('LIVE OK: admin unlocked on production')
await browser.close()
