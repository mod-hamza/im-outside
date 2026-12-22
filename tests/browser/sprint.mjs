/* global AudioContext, OscillatorNode, window */
import { expect } from '@playwright/test'
import { timed } from './game.mjs'

const button = (page, name) => page.getByRole('button', { name, exact: true }).click()

async function daily(page) {
  await page.click('#daily')
  await button(page, 'Start daily')
  await expect(page.locator('#heat')).toHaveText('40 s')
}

export async function speakers(page) {
  // Observe the Web Audio graph without replacing its synthesis or playback.
  await page.addInitScript(() => {
    if (!window.AudioContext) return
    const start = OscillatorNode.prototype.start
    const create = AudioContext.prototype.createPanner
    window.oscillatorStarts = 0
    window.panners = []
    OscillatorNode.prototype.start = function (...args) {
      window.oscillatorStarts++
      return start.apply(this, args)
    }
    if (create) AudioContext.prototype.createPanner = function (...args) {
      const node = create.apply(this, args)
      window.panners.push(node)
      return node
    }
  })
  await timed(page)
  await page.click('.sound')
  await daily(page)
  await page.keyboard.down('ArrowLeft')
  await page.clock.fastForward(1100)
  await page.keyboard.up('ArrowLeft')
  await page.click('#pause')
  await page.click('#listen')
  await expect(page.locator('#title')).toHaveText('Sound check')
  await button(page, 'Enable sound')
  const spatial = await page.locator('#panel small').innerText()
  await expect(page.locator('[data-speaker]')).toHaveCount(4)
  for (const [side, x, z] of [['Front', 0, -1], ['Left', -1, 0], ['Right', 1, 0], ['Back', 0, 1]]) {
    const before = await page.evaluate(() => {
      window.panners.length = 0
      return window.oscillatorStarts
    })
    const preview = page.locator('[data-speaker="' + side + '"]')
    await preview.click()
    await expect(preview).toHaveClass(/gold/)
    await expect(page.locator('[data-speaker].gold')).toHaveCount(1)
    await expect.poll(() => page.evaluate(() => window.oscillatorStarts)).toBeGreaterThan(before)
    if (/headphone/i.test(spatial)) {
      const [positionX, positionZ] = await page.evaluate(() => {
        const first = window.panners[0]
        return [first.positionX.value, first.positionZ.value]
      })
      expect(positionX).toBeCloseTo(x)
      expect(positionZ).toBeCloseTo(z)
    }
    await page.clock.fastForward(5000)
  }
  await button(page, 'Back to pause')
  await button(page, 'Continue')
  await expect(page.locator('#heat')).toHaveText('39 s')
  await expect(page.locator('#limits')).toHaveText(/calls 1\/1.*horns 1\/1/i)
}

async function runTo(page, west, north) {
  // Both legs begin with the player centred. The camera targets six pixels
  // above the player's tile centre, with 16 game pixels per tile.
  const point = await page.locator('#street').evaluate((canvas, [west, north]) => {
    const r = canvas.getBoundingClientRect()
    return [r.x + r.width * (.5 - 16 * west / canvas.width),
      r.y + r.height * (.5 + (6 - 16 * north) / canvas.height)]
  }, [west, north])
  await page.touchscreen.tap(...point)
  await expect(page.locator('#tap')).toHaveText('◇')
  // Each route leg covers eight tiles in under 1.8 seconds at running speed.
  await page.clock.fastForward(900)
  await page.clock.fastForward(900)
}

export async function sprint(page) {
  await timed(page)
  await page.tap('#start')
  const run = page.locator('#run')
  await expect(run).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.down('Shift')
  await expect(run).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.down('ArrowLeft')
  await page.clock.fastForward(1000)
  await page.clock.fastForward(1000)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.up('Shift')
  await expect(run).toHaveAttribute('aria-pressed', 'false')
  // Read the actual distance from the result. At 4.5 tiles/s this must be nine.
  for (let i = 0; i < 44; i++) await page.clock.fastForward(1000)
  await expect(page.locator('#stats')).toContainText(/You walked 9\.0\b/)
  await page.tap('#retry')
  await page.tap('#guide')
  await page.tap('[data-turn="0"]')
  await page.tap('#run')
  await expect(run).toHaveAttribute('aria-pressed', 'true')
  await runTo(page, 8, 0)
  await runTo(page, 6, 2)
  await page.clock.fastForward(300)
  await expect(page.locator('#outcome')).toHaveText(/delivered hot/i)
  await expect(page.locator('#medal')).toHaveText(/★★★.*5\.\d s.*1 call/i)
  await page.tap('#retry')
  await expect(run).toHaveAttribute('aria-pressed', 'false')
  await page.tap('#run')
  await page.tap('#run')
  await expect(run).toHaveAttribute('aria-pressed', 'false')
}

export async function guide(page) {
  const time = Date.parse('2026-12-22T12:00:00Z')
  await page.clock.install({ time: new Date(time) })
  await page.goto('/')
  await page.click('#help')
  await expect(page.locator('.how strong')).toHaveText(['Listen', 'Match', 'Guide', 'Meet'])
  await page.locator('#panel').getByRole('button', { name: 'Find my food' }).click()
  await expect(page.locator('#loading')).toBeHidden({ timeout: 15000 })
  await page.clock.pauseAt(new Date(time + 60_000))
  const snap = page.locator('#snap')
  await expect(page.locator('#game')).toHaveAttribute('data-cue', 'horn')
  const hint = await page.locator('#hint').boundingBox()
  const radio = await page.locator('#radio').boundingBox()
  expect(hint.y + hint.height).toBeLessThan(radio.y)
  await page.click('#horn')
  await expect(page.locator('#game')).toHaveAttribute('data-cue', 'snap')
  await page.setViewportSize({ width: 640, height: 360 })
  await snap.click()
  const fits = () => page.locator('#sheet').evaluate(s => s.scrollHeight <= s.clientHeight && s.scrollWidth <= s.clientWidth)
  expect(await fits()).toBe(true)
  await expect(page.locator('#title')).toHaveText('Rider photo')
  await expect(page.getByRole('img', { name: /rider beside.*tank/i })).toBeVisible()
  await page.click('#close')
  await expect(page.locator('#heat')).toHaveText('43 s')
  await expect(page.locator('#game')).toHaveAttribute('data-cue', 'guide')
  await expect(page.locator('#limits')).toContainText(/1 call/i)
  await page.click('#guide')
  const bakery = page.getByRole('button', { name: /bakery rider’s right/i })
  const clinic = page.getByRole('button', { name: /clinic rider’s left/i })
  await expect(bakery).toContainText('Rider’s right')
  await expect(clinic).toContainText('Rider’s left')
  expect(await fits()).toBe(true)
  for (const turn of [bakery, clinic]) {
    const artwork = turn.locator('canvas.badge')
    await expect(artwork).toBeVisible()
    await expect(artwork).toHaveAttribute('aria-hidden', 'true')
  }
  const distinct = await page.locator('[data-turn] .badge').evaluateAll(items => {
    const previews = new Set()
    for (const canvas of items) {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
      if (new Set(new Uint32Array(pixels.data.buffer)).size < 2) return false
      previews.add(canvas.toDataURL())
    }
    return previews.size === 2
  })
  expect(distinct).toBe(true)
  await expect(page.locator('#panel input')).toBeHidden()
  await page.click('#moreCall')
  await expect(page.locator('#panel input')).toBeVisible()
  await expect(page.locator('#photo')).toBeFocused()
  await expect(page.locator('[data-turn]')).toHaveCount(0)
  expect(await fits()).toBe(true)
  await page.click('#sendRider')
  await page.setViewportSize({ width: 390, height: 844 })
  const art = await bakery.locator('.badge').evaluate(c => c.toDataURL())
  await bakery.click()
  await expect(page.locator('#game')).toHaveAttribute('data-cue', '')
  await expect(snap.locator('.onRoad')).toBeVisible()
  const landmark = page.locator('#receipt .badge')
  expect(await landmark.evaluate(c => c.toDataURL())).toEqual(art)
  await expect(snap).toBeDisabled()
  for (let i = 0; i < 4; i++) await page.clock.fastForward(1000)
  await expect(snap).toBeEnabled()
  await expect(snap.locator('.onRoad')).toBeHidden()
  await expect(landmark).toBeVisible()
  await page.click('#receipt')
  await expect(page.locator('.rendezvous')).toHaveText('Meet at Bakery')
  await page.click('#close')
  await page.click('#pause')
  await button(page, 'Main menu')
  await daily(page)
  await expect(landmark).toHaveCount(0)
  await snap.click()
  await page.click('#close')
  await expect(snap).toBeDisabled()
  await page.click('#guide')
  await expect(page.locator('#message')).toContainText(/daily call used/i)
  await expect(page.locator('#heat')).toHaveText('38 s')
  await expect(page.locator('#limits')).toHaveText(/calls 0\/1.*horns 1\/1/i)
  await page.click('#horn')
  await page.click('#horn')
  await expect(page.locator('#message')).toHaveText('One horn per Daily Delivery.')
  if (await page.locator('#depth').isVisible()) {
    await page.tap('#cw')
    await expect(page.locator('#message')).toHaveText('View rotated.')
  }
  await page.click('#guide')
  await expect(page.locator('#message')).toHaveText('Daily call used. Check Clues.')
  await expect(page.locator('#heat')).toHaveText('38 s')
}
