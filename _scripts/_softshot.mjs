// Temporary screenshot helper for the soft-delete admin feature. Serves
// dist/web, seeds legacy NeDB data through IndexedDB (the browser datastore
// imports it on first use), then drives the real remove/reset UI.
import { chromium } from '../node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

const ROOT = 'dist/web'
const PORT = 8734
const ORIGIN = `http://localhost:${PORT}`

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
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
const historyDocs = [
  { _id: 'h1', videoId: 'vid_removed_seed', title: 'Removed Seed: Ancient Rome Documentary', author: 'History Hub', authorId: 'UC444', published: now - 86400e3 * 60, description: '', lengthSeconds: 1200, watchProgress: 1200, timeWatched: now - 86400e3 * 3, isWatched: true, type: 'video', removedAt: now - 86400e3 },
  { _id: 'h2', videoId: 'vid_integrals', title: 'Calculus Lecture 12: Integrals', author: 'Math Academy', authorId: 'UC222', published: now - 86400e3 * 30, description: '', lengthSeconds: 1500, watchProgress: 1200, timeWatched: now - 86400e3, isWatched: true, type: 'video' },
  { _id: 'h3', videoId: 'vid_grammar', title: 'English Grammar: Conditionals', author: 'Learn English', authorId: 'UC333', published: now - 86400e3 * 20, description: '', lengthSeconds: 900, watchProgress: 300, timeWatched: now - 3600e3 * 5, isWatched: false, type: 'video' },
  { _id: 'h4', videoId: 'vid_renaissance', title: 'World History: The Renaissance', author: 'History Hub', authorId: 'UC444', published: now - 86400e3 * 10, description: '', lengthSeconds: 1800, watchProgress: 0, timeWatched: now - 3600e3, isWatched: false, type: 'video' },
]
const statsDocs = [
  { _id: 's1', date: '2026-02-05', seconds: 1200 },
  { _id: 's2', date: '2026-02-06', seconds: 800 },
  { _id: 's3', date: '2026-02-07', seconds: 2500 },
]
const historyDb = historyDocs.map(r => JSON.stringify(r)).join('\n') + '\n'
const statsDb = statsDocs.map(r => JSON.stringify(r)).join('\n') + '\n'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 1400 } })
page.setDefaultTimeout(30000)
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 200)))

// Seed the legacy NeDB datastores on the app's origin before the app opens
// them (any non-app URL on the origin shares IndexedDB).
await page.goto(`${ORIGIN}/placeholder.html`)
await page.evaluate(async ([historyText, statsText]) => {
  await new Promise((resolve, reject) => {
    const req = indexedDB.open('NeDB')
    req.onupgradeneeded = () => req.result.createObjectStore('nedbdata')
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction('nedbdata', 'readwrite')
      const store = tx.objectStore('nedbdata')
      store.put(historyText, 'history.db')
      store.put(statsText, 'watch-stats.db')
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    }
    req.onerror = () => reject(req.error)
  })
}, [historyDb, statsDb])

// First app load: the browser datastore imports the seeded legacy files.
await page.goto(`${ORIGIN}/#/`)
await page.waitForTimeout(4000)
if (await page.locator('.tutorialSkip').count()) await page.click('.tutorialSkip')

// The History page shows only the three active records; the seeded removed
// one is hidden from the student.
await page.goto(`${ORIGIN}/#/history`)
await page.waitForSelector('.ft-list-video, .videoTitle, .h3Title', { timeout: 30000 })
const rows = await page.locator('.ft-list-video').count()
console.log('history rows visible:', rows)
await page.screenshot({ path: 'admin-softdelete-history.png' })

// Remove one row through its context menu (the real soft-delete path).
await page.locator('.ft-list-video').first().click({ button: 'right' })
await page.waitForSelector('.contextMenu .menuItem')
await page.locator('.contextMenu .menuItem', { hasText: 'إزالة' }).first().click()
await page.waitForTimeout(1500)
console.log('after remove, rows:', await page.locator('.ft-list-video').count())

// Reset the watch statistics through the Stats page. Seeded stats trigger
// the "imported watch time" prompt; dismiss it with Cancel first.
await page.goto(`${ORIGIN}/#/stats`)
await page.waitForSelector('.resetStatsButton', { timeout: 30000 })
if (await page.locator('.prompt').count()) {
  await page.locator('.prompt .btn').last().click()
  await page.waitForTimeout(600)
}
await page.locator('.resetStatsButton').click()
await page.waitForSelector('.prompt .btn')
// FtPrompt's first option is the destructive "reset" confirm.
await page.locator('.prompt .btn').first().click()
await page.waitForTimeout(1500)

// Admin: unlock, then screenshot the dashboard.
await page.goto(`${ORIGIN}/#/admin`)
await page.waitForSelector('.pinPadKey', { timeout: 30000 })
for (const digit of '123456789') {
  await page.locator('.pinPadKey').filter({ hasText: new RegExp(`^${digit}$`) }).first().click()
}
await page.locator('.unlockButton').click()
await page.waitForSelector('.historyFilter', { timeout: 30000 })
await page.waitForTimeout(1500)
await page.screenshot({ path: 'admin-softdelete-all.png', fullPage: true })
console.log('inert elements:', await page.evaluate(() => document.querySelectorAll('[inert], dialog[open]').length))

// FtSelect wraps a native select; set its value directly (the page's modal
// layer makes Playwright's actionability check see it as inert).
const setFilter = value => page.locator('.historyFilter select').evaluate((el, v) => {
  el.value = v
  el.dispatchEvent(new Event('change', { bubbles: true }))
}, value)

// Removed-only filter.
await setFilter('removed')
await page.waitForTimeout(800)
await page.screenshot({ path: 'admin-softdelete-removed.png', fullPage: true })

// Visible-only filter.
await setFilter('visible')
await page.waitForTimeout(800)
await page.screenshot({ path: 'admin-softdelete-visible.png', fullPage: true })

await browser.close()
server.close()
console.log('done')
