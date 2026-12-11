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
const docs = [
  { _id: 'h1', videoId: 'v1', title: 'Video One', author: 'Ch A', authorId: 'UC1', published: now - 86400e3 * 60, description: '', lengthSeconds: 900, watchProgress: 900, timeWatched: now - 86400e3 * 5, isWatched: true, type: 'video' },
  { _id: 'h2', videoId: 'v2', title: 'Video Two', author: 'Ch B', authorId: 'UC2', published: now - 86400e3 * 30, description: '', lengthSeconds: 800, watchProgress: 200, timeWatched: now - 86400e3 * 2, isWatched: false, type: 'video' },
  { _id: 'h3', videoId: 'v3', title: 'Video Three', author: 'Ch C', authorId: 'UC3', published: now - 86400e3 * 20, description: '', lengthSeconds: 700, watchProgress: 100, timeWatched: now - 3600e3, isWatched: false, type: 'video' },
]
const historyDb = docs.map(r => JSON.stringify(r)).join('\n') + '\n'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 1200 } })
page.setDefaultTimeout(30000)
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE-ERR', m.text().slice(0, 200)) })
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 250)))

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

await page.goto(`${ORIGIN}/#/history`)
await page.waitForSelector('.ft-list-video', { timeout: 30000 })
console.log('initial rows:', await page.locator('.ft-list-video').count())

// Path 1: context-menu remove on one row.
await page.locator('.ft-list-video').first().click({ button: 'right' })
await page.waitForSelector('.contextMenu .menuItem')
await page.locator('.contextMenu .menuItem', { hasText: 'إزالة' }).first().click()
await page.waitForTimeout(1500)
console.log('after single remove:', await page.locator('.ft-list-video').count())

// Path 2: header "Delete" (cleanup) -> choose a period -> Delete.
await page.locator('.historyActionButton').first().click()
await page.waitForSelector('.prompt')
await page.screenshot({ path: 'debug-cleanup-prompt.png' })
// The prompt's destructive button (حذف)
await page.locator('.prompt .btn').first().click()
await page.waitForTimeout(2000)
console.log('after cleanup delete:', await page.locator('.ft-list-video').count())
await page.screenshot({ path: 'debug-after-cleanup.png' })

// Path 3: reload -> what comes back?
await page.reload()
await page.waitForTimeout(4000)
if (await page.locator('.tutorialSkip').count()) await page.click('.tutorialSkip')
await page.goto(`${ORIGIN}/#/history`)
await page.waitForTimeout(2500)
console.log('rows after reload:', await page.locator('.ft-list-video').count())

await browser.close()
server.close()
console.log('done')
