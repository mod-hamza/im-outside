/* global console, document, HTMLCanvasElement */
import { expect } from '@playwright/test'
import { PerspectiveCamera, Vector3 } from 'three'
import { timed, walk, checkLayout } from './game.mjs'

// Project a ground tile under the first clockwise rotation. Dispatch an actual touch
// to the corresponding CSS pixel, leaving hit-testing and pathfinding to the app.
async function touchLeg(page, dx, dz) {
  const { x, y, width, height } = await page.locator('#depth').boundingBox()
  const aspect = width / height
  const camera = new PerspectiveCamera(44, aspect, 0.5, 150)
  const d = 8.45 / Math.min(1, Math.max(.72, aspect))
  const angle = .462 + Math.PI / 2
  camera.position.set(Math.sin(angle) * d * .828, .867 + d * .561, Math.cos(angle) * d * .828)
  camera.lookAt(0, .867, 0)
  camera.updateMatrixWorld()
  const p = new Vector3(dx, 0, dz).project(camera)
  await page.touchscreen.tap(x + width * (1 + p.x) / 2, y + height * (1 - p.y) / 2)
  await expect(page.locator('#tap')).toBeVisible()
  await expect(page.locator('#tap')).toHaveText('◇')
  await page.clock.fastForward(1000)
}

export async function depth(page) {
  const time = Date.parse('2026-12-22T12:00:00Z')
  await page.clock.install({ time: new Date(time) })
  await page.goto('/')
  const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))
  await page.tap('#start')
  await expect(page.locator('#loading')).toBeHidden({ timeout: 15000 })
  await page.clock.pauseAt(new Date(time + 60_000))
  if (!webgl) {
    console.log('No WebGL2 available, checking automatic fallback')
    await expect(page.locator('#street')).toBeVisible()
    await expect(page.locator('#message')).toContainText(/3D unavailable/i)
    return
  }
  const scene = page.locator('#depth')
  await expect(scene).toBeVisible()
  await expect(page.locator('#street')).toBeHidden()
  expect(await scene.evaluate(c => c.getContext('webgl2')?.isContextLost())).toBe(false)
  await page.tap('#cw')
  await page.clock.fastForward(50)
  await page.tap('#guide')
  await page.tap('[data-turn="0"]')
  for (let i = 0; i < 7; i++) await touchLeg(page, -2, 0)
  await touchLeg(page, 0, -2)
  await expect(page.locator('#outcome')).toHaveText(/delivered hot/i)
  await expect(page.locator('#medal')).toContainText(/1 call/i)
  await page.tap('#retry')
  await page.tap('#cw')
  await page.clock.fastForward(50)
  await page.tap('#guide')
  await page.tap('[data-turn="0"]')
  // A quarter turn makes screen up point west and screen right point north.
  await walk(page, 'w'.repeat(14) + 'dd')
  await expect(scene).toBeVisible()
  await checkLayout(page, '#game')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.tap('#retry')
  await page.tap('#call')
  await page.tap('[data-ask=above]')
  await expect(page.locator('#answer .badge')).toBeVisible()
  await page.tap('#resumeClue')
  for (const [view, canvas] of [['2D', '#street'], ['3D', '#depth']]) {
    await page.tap('#pause')
    await page.getByRole('button', { name: 'Switch to ' + view }).tap()
    await expect(page.locator(canvas)).toBeVisible()
    await expect(page.locator('#heat')).toHaveText('43 s')
    await expect(page.locator('#receipt')).toContainText('1')
  }
}

export async function unavailable(page) {
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype
    const context = canvas.getContext
    canvas.getContext = function (type, options) {
      return type === 'webgl2' ? null : context.call(this, type, options)
    }
  })
  await page.goto('/')
  await page.click('#start')
  await expect(page.locator('#message')).toContainText(/3D unavailable/i, { timeout: 15000 })
  await expect(page.locator('#street')).toBeFocused()
  await page.click('#call')
  await page.click('[data-ask=above]')
  await expect(page.locator('#message')).toContainText(/tank/i)
}

export async function skip(page) {
  await timed(page, undefined, '/')
  await page.click('#start')
  await expect(page.locator('#loading')).toBeVisible()
  await page.click('#skip')
  await page.clock.fastForward(500)
  await expect(page.locator('#street')).toBeFocused()
  await expect(page.locator('#depth')).toBeHidden()
  await page.click('#guide')
  await page.click('[data-turn="0"]')
  await walk(page, 'a'.repeat(14) + 'ww')
}
