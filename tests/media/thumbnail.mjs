/* global document, Buffer */
// Run node tests/media/thumbnail.mjs from the project root for the 3:2 Devpost card.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const server = await createServer({
  server: { host: '127.0.0.1', port: 5188, strictPort: true, ws: false, hmr: false },
})
let browser
try {
  await server.listen()
  const bundled = chromium.executablePath()
  browser = await chromium.launch({ executablePath: existsSync(bundled) ? bundled : '/usr/bin/chromium' })
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.goto(server.resolvedUrls.local[0])
  const data = await page.evaluate(async () => {
    const { createTitle } = await import('/src/title/index.ts')
    const { logo } = await import('/src/ui/pixels.ts')
    const street = document.createElement('canvas')
    createTitle(street)(0, true)
    const mark = logo()
    const card = document.createElement('canvas')
    card.width = 1500
    card.height = 1000
    const ctx = card.getContext('2d', { alpha: false })
    ctx.imageSmoothingEnabled = false

    // Centre on the wall and its two number plates at exactly 5× the pixel grid.
    ctx.drawImage(street, 178, 56, 300, 200, 0, 0, card.width, card.height)
    const shade = ctx.createLinearGradient(0, 0, 0, 520)
    shade.addColorStop(0, '#17152add')
    shade.addColorStop(.4, '#19163470')
    shade.addColorStop(.74, '#19163400')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, card.width, card.height)

    // Set the two rows of the game's wordmark side by side above the gate lights.
    // Row 19 shares a shadow with OUTSIDE, so keep it on the second word only.
    ctx.drawImage(mark, 0, 0, 34, 19, 85, 54, 340, 190)
    ctx.drawImage(mark, 0, 19, 91, 21, 505, 54, 910, 210)
    return card.toDataURL('image/png')
  })
  const png = Buffer.from(data.split(',')[1], 'base64')
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  assert.equal(png.readUInt32BE(16), 1500)
  assert.equal(png.readUInt32BE(20), 1000)
  assert.ok(png.length < 5_000_000, 'Thumbnail exceeds Devpost’s size limit')
  await writeFile('docs/media/thumbnail.png', png)
} finally {
  await browser?.close()
  await server.close()
}
