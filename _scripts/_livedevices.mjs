import { chromium } from '../node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 1500 } })
page.setDefaultTimeout(45000)
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 200)))

// Skip onboarding, then sit on the app so its own telemetry reporter fires
// (~15s after startup) — the headless browser should appear as a device.
await page.goto('https://malik-tube.vercel.app/#/')
await page.waitForTimeout(5000)
if (await page.locator('.tutorialSkip').count()) await page.click('.tutorialSkip')
await page.waitForTimeout(20000) // telemetry fires ~15s after mount

await page.goto('https://malik-tube.vercel.app/#/admin')
await page.waitForSelector('.pinPadKey')
for (const digit of '123456789') {
  await page.locator('.pinPadKey').filter({ hasText: new RegExp(`^${digit}$`) }).first().click()
}
await page.locator('.unlockButton').click()
await page.waitForSelector('.historyFilter')
await page.waitForTimeout(2500)
await page.screenshot({ path: 'admin-devices-list.png', fullPage: true })
console.log('device rows:', await page.locator('.deviceTable tbody tr').count())

// Select a server device by its display name.
const rows = page.locator('.deviceTable tbody tr')
for (const [id, name] of [['tablet', "Sara's Tablet"], ['laptop', "Ahmad's Laptop"]]) {
  const row = rows.filter({ hasText: name })
  if (await row.count()) {
    await row.click()
    await page.waitForTimeout(2000)
    await page.screenshot({ path: `admin-device-${id}.png`, fullPage: true })
    console.log(`${name}:`, await page.locator('.historyRow').count(), 'history rows shown')
  } else {
    console.log(`${name}: row not found`)
  }
}
await browser.close()
console.log('done')
