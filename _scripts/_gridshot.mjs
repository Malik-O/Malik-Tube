import { chromium } from '../node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

const ROOT = 'dist/web'
const PORT = 8736
const ORIGIN = `http://localhost:${PORT}`

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(req.url.split('?')[0])
    const file = join(ROOT, path === '/' ? 'index.html' : path)
    const data = await readFile(file)
    res.writeHead(200, { 'content-type': types[extname(file).toLowerCase()] ?? 'application/octet-stream' })
    res.end(data)
  } catch {
    res.writeHead(404); res.end()
  }
})
await new Promise(resolve => server.listen(PORT, resolve))

const now = Date.now()
// Real video IDs so i.ytimg.com thumbnails resolve.
const docs = [
  { _id: 'h1', videoId: 'dQw4w9WgXcQ', title: 'Rick Astley - Never Gonna Give You Up (Official Video)', author: 'Rick Astley', authorId: 'UCuAXFkgsw1Lo7SS8AAWXlvg', published: now - 86400e3 * 60, description: '', lengthSeconds: 213, watchProgress: 213, timeWatched: now - 86400e3 * 5, isWatched: true, type: 'video' },
  { _id: 'h2', videoId: '9bZkp7q19f0', title: 'PSY - GANGNAM STYLE (Official M/V)', author: 'officialpsy', authorId: 'UCrDkAvwZum-UTjHmzDI2iUw', published: now - 86400e3 * 30, description: '', lengthSeconds: 253, watchProgress: 80, timeWatched: now - 86400e3 * 2, isWatched: false, type: 'video' },
  { _id: 'h3', videoId: 'kJQP7kiw5Fk', title: 'Luis Fonsi - Despacito ft. Daddy Yankee', author: 'Luis Fonsi', authorId: 'UCxoq-PAQeSykM9zBgCzrzlQ', published: now - 86400e3 * 20, description: '', lengthSeconds: 282, watchProgress: 140, timeWatched: now - 3600e3, isWatched: false, type: 'video' },
  // A removed entry: badge + dimming must show.
  { _id: 'h4', videoId: '60ItHLz5WEA', title: 'Alan Walker - Faded', author: 'Alan Walker', authorId: 'UCJrOtniJ0-NWz37R30urifQ', published: now - 86400e3 * 20, description: '', lengthSeconds: 212, watchProgress: 212, timeWatched: now - 7200e3, isWatched: true, type: 'video', removedAt: now - 3500e3 },
]
const historyDb = docs.map(r => JSON.stringify(r)).join('\n') + '\n'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 1400 } })
page.setDefaultTimeout(30000)

await page.goto(`${ORIGIN}/placeholder.html`)
await page.evaluate(async (historyText) => {
  await new Promise((resolve, reject) => {
    const req = indexedDB.open('NeDB')
    req.onupgradeneeded = () => req.result.createObjectStore('nedbdata')
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction('nedbdata', 'readwrite')
      tx.objectStore('nedbdata').put(historyText, 'history.db')
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    }
    req.onerror = () => reject(req.error)
  })
}, historyDb)

await page.goto(`${ORIGIN}/#/`)
await page.waitForTimeout(4000)
if (await page.locator('.tutorialSkip').count()) await page.click('.tutorialSkip')

// Confirm the removed entry is hidden from the student's history page.
await page.goto(`${ORIGIN}/#/history`)
await page.waitForSelector('.ft-list-video', { timeout: 30000 })
console.log('student history rows (expect 3):', await page.locator('.ft-list-video').count())

// Also verify the single-delete fix: remove one, reload, confirm gone.
await page.locator('.ft-list-video').first().click({ button: 'right' })
await page.waitForSelector('.contextMenu .menuItem')
await page.locator('.contextMenu .menuItem', { hasText: 'إزالة' }).first().click()
await page.waitForSelector('.contextMenu', { state: 'detached' })
await page.reload()
await page.waitForTimeout(3000)
if (await page.locator('.tutorialSkip').count()) await page.click('.tutorialSkip')
await page.goto(`${ORIGIN}/#/history`)
await page.waitForTimeout(2500)
console.log('rows after remove+reload (expect 2):', await page.locator('.ft-list-video').count())

// Admin grid
await page.goto(`${ORIGIN}/#/admin`)
await page.waitForSelector('.pinPadKey')
for (const digit of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) {
  await page.locator('.pinPadKey', { hasText: new RegExp(`^${digit}$`) }).first().click()
}
await page.locator('.unlockButton').click()
await page.waitForSelector('.historyGrid', { timeout: 20000 })
// Let remote thumbnails finish loading.
await page.waitForTimeout(5000)
await page.locator('.historyGrid').scrollIntoViewIfNeeded()
await page.screenshot({ path: 'admin-grid.png' })
console.log('grid cards:', await page.locator('.historyCard').count())
console.log('grid thumbnails loaded:', await page.locator('.historyThumb').count())

// Removed-only filter view.
await page.evaluate(() => {
  const select = document.querySelector('.historyFilter select.nativeSelect')
  select.value = 'removed'
  select.dispatchEvent(new Event('change', { bubbles: true }))
})
await page.waitForTimeout(800)
await page.locator('.historyGrid').scrollIntoViewIfNeeded()
await page.screenshot({ path: 'admin-grid-removed.png' })
console.log('removed cards:', await page.locator('.historyCard').count())

await browser.close()
server.close()
console.log('done')
