// Playwright smoke test: serves dist/, opens the game, waits for the sim to tick and a frame to render,
// captures a screenshot and fails on any console error. Uses the globally installed playwright.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
const require = createRequire('/opt/node-tools/node_modules/')
const { chromium } = require('playwright')

const dist = join(process.cwd(), 'dist')
if (!existsSync(join(dist, 'index.html'))) { console.error('dist/index.html missing: run pnpm build first'); process.exit(2) }
const html = readFileSync(join(dist, 'index.html'))
const server = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html) })
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port
mkdirSync('scripts/out', { recursive: true })

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`) })
await page.goto(`http://127.0.0.1:${port}/`)
// The game exposes window.__hvh = { ticks(): number, frames(): number, state(): object } for tooling.
try {
  await page.waitForFunction(() => globalThis.__hvh && globalThis.__hvh.ticks() > 64 && globalThis.__hvh.frames() > 10, null, { timeout: 20000 })
} catch (e) {
  errors.push(`timeout waiting for ticks/frames: ${e.message}`)
}
const info = await page.evaluate(() => (globalThis.__hvh ? { ticks: globalThis.__hvh.ticks(), frames: globalThis.__hvh.frames(), state: globalThis.__hvh.state() } : null))
await page.screenshot({ path: 'scripts/out/smoke.png' })
const extra = process.argv.slice(2)
for (const step of extra) {
  // optional scripted steps: "key:Insert", "wait:2000", "shot:name.png"
  const [k, v] = step.split(':')
  if (k === 'key') await page.keyboard.press(v)
  if (k === 'wait') await page.waitForTimeout(Number(v))
  if (k === 'shot') await page.screenshot({ path: `scripts/out/${v}` })
  if (k === 'click') await page.mouse.click(640, 360)
}
await browser.close(); server.close()
console.log(JSON.stringify({ info, errors }, null, 2))
if (errors.length) process.exit(1)
