/* global document */
// Run from the project root with node tests/media/social.mjs. This renders the
// actual pixel art once for link previews. The game itself always draws it live.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const server = await createServer({
  server: { host: '127.0.0.1', port: 5199, strictPort: true, ws: false, hmr: false },
})
let browser
try {
  await server.listen()
  const bundled = chromium.executablePath()
  const executablePath = existsSync(bundled) ? bundled : '/usr/bin/chromium'
  browser = await chromium.launch({ executablePath })
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: 'reduce',
  })
  const loaded = []
  page.on('request', request => loaded.push(request.url()))
  await page.goto('http://127.0.0.1:5199/')
  const path = 'assets/gates-v1.png'
  const root = 'https://mod-hamza.github.io/im-outside/'
  assert.equal(await page.locator('[property="og:image"]').getAttribute('content'), root + path)
  assert.equal(await page.locator('[name="twitter:image"]').getAttribute('content'), root + path)
  await page.waitForSelector('#menu h1 canvas')
  await page.waitForFunction(() => {
    const canvas = document.querySelector('#night')
    return canvas.getContext('2d').getImageData(240, 120, 1, 1).data[3] > 0
  })
  assert.ok(!loaded.some(url => url.endsWith(path)), 'Preview downloaded at game launch')
  await page.addStyleTag({ content: `
    .corner, #menu > :not(h1, .tag) { display: none }
    #menu { width: 417px; margin-left: 54px; gap: 20px }
    .tag { font-size: 28px }
    #home:after { background: linear-gradient(90deg, #0e0e27dc, #19152c99 31%, transparent 50%) }
  ` })
  await mkdir('public/assets', { recursive: true })
  await page.screenshot({ path: 'public/' + path })
} finally {
  await browser?.close()
  await server.close()
}
