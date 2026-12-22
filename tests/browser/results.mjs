/* global document, innerHeight, innerWidth */
// Run from the project root with node tests/browser/results.mjs.
import { existsSync } from 'node:fs'
import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'
import { walk } from './game.mjs'

const server = await createServer({
  server: { host:'127.0.0.1', port:5196, strictPort:true, ws:false, hmr:false },
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: existsSync(chromium.executablePath()) ? chromium.executablePath() : '/usr/bin/chromium',
  })
  const page = await browser.newPage({ reducedMotion:'reduce', viewport:{ width:1366, height:768 } })
  const time = Date.parse('2026-12-22T12:00:00Z')
  await page.clock.install({time:new Date(time)})
  await page.goto(server.resolvedUrls.local[0])
  await page.click('#start')
  await expect(page.locator('#depth')).toBeVisible({timeout:30000})
  await page.clock.pauseAt(new Date(time+60000))
  await page.keyboard.press('h')
  await page.keyboard.press('h') // The second press is on cooldown.
  await page.keyboard.press('g')
  await page.click('[data-turn="0"]')
  await walk(page, 'ddd' + 'a'.repeat(17) + 'ww')
  await expect(page.locator('#retry')).toBeFocused()
  await expect(page.locator('#medal')).toHaveText(/★★★.*1 call/)
  await expect(page.locator('#resultHonks')).toHaveText('1')
  await expect(page.locator('#wrongTurns')).toHaveText('1')
  await expect(page.locator('#satisfaction')).toHaveText('Delighted')
  await expect(page.locator('#live')).toContainText('1 honk, 1 wrong turn')
  const issues = []
  for (const [width,height] of [[1366,768],[390,844],[320,568],[640,360],[568,320],[768,1024]]) {
    await page.setViewportSize({width,height})
    await page.clock.fastForward(200)
    await page.clock.fastForward(200)
    await page.screenshot({path:'test-results/results/'+width+'.png'})
    const clipped = await page.evaluate(() => {
      const nodes = document.querySelectorAll('#results, #score > div, #results button, #outcome, .rating, #depth')
      return [...nodes].filter(node => {
        const r=node.getBoundingClientRect()
        return !r.width || !r.height || r.left < 0 || r.top < 0 || r.right > innerWidth ||
          r.bottom > innerHeight || node.scrollWidth > node.clientWidth+1 || (node.id === 'results' && node.scrollHeight > node.clientHeight+1)
      }).map(node=>[node.id || node.className,node.getBoundingClientRect().toJSON()])
    })
    if (clipped.length) issues.push({width,height,clipped})
  }
  await page.keyboard.press('r')
  await page.keyboard.press('g')
  await page.click('[data-turn="0"]')
  await walk(page,'a'.repeat(14)+'ww')
  await expect(page.locator('#wrongTurns')).toHaveText('0')
  await expect(page.locator('#resultHonks')).toHaveText('0')
  expect(issues).toEqual([])
} finally {
  await browser?.close()
  await server.close()
}
