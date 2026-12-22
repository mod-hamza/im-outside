/* global document, DOMException, Event, localStorage, navigator, window */
import { expect } from '@playwright/test'
import { timed, walk } from './game.mjs'

const draft = 'If you see the tank, head to the bakery.'
const configured = page => page.route('**/api/status', route => route.fulfill({ json: { radio: 'configured' } }))
const movement = request => {
  const { turnId, revision } = request.postDataJSON()
  return { json: { turnId, revision, decision: { action: 'call', to: 'bread' } } }
}

async function open(page) {
  await page.click('#call')
  await expect(page.locator('#mic')).toBeEnabled()
  await page.fill('input', draft)
}

async function finish(page) {
  await page.click('#sendRider')
  await page.click('[data-turn="0"]')
  await expect(page.locator('#message')).toContainText(/bakery/i)
  await walk(page, 'a'.repeat(14) + 'ww')
  await expect(page.locator('#medal')).toContainText(/1 call/i)
}

// A controlled server wait lets us change the UI midway through a real fetch.
async function hold(page, endpoint, response) {
  const pending = Promise.withResolvers()
  const url = '**/api/' + endpoint
  await page.route(url, route => pending.resolve(route), { times: 1 })
  return {
    request: page.waitForRequest(url),
    async resume() {
      const route = await pending.promise
      await route.fulfill(response(route.request()))
    },
  }
}

export async function transport(page) {
  await configured(page)
  await timed(page)
  await page.click('#start')
  for (const reply of [{ status: 503 }, { json: { malformed: true } }, { status: 429 }]) {
    await page.route('**/api/interpret', r => r.fulfill(reply), { times: 1 })
    await open(page)
    await page.locator('input').press('Enter')
    await expect(page.locator('#notice')).toContainText(/busy/i)
    await expect(page.locator('input')).toHaveValue(draft)
    await expect(page.locator('#heat')).toHaveText('45 s')
    await finish(page)
    await page.click('#retry')
  }
}

export async function timeout(page) {
  await configured(page)
  await timed(page)
  await page.click('#start')
  await open(page)
  const call = await hold(page, 'interpret', movement)
  await page.keyboard.press('Enter')
  await call.request
  await page.clock.fastForward(3100)
  await expect(page.locator('#notice')).toContainText(/busy/i)
  await call.resume()
  await expect(page.locator('input')).toHaveValue(draft)
  await expect(page.locator('#heat')).toHaveText('45 s')
  await finish(page)
}

export async function staleReply(page) {
  await configured(page)
  await timed(page)
  await page.click('#start')
  await open(page)
  let calls = 0
  page.on('request', r => {
    if (r.url().endsWith('/api/interpret')) calls++
  })
  const call = await hold(page, 'interpret', movement)
  await page.keyboard.press('Enter')
  await call.request
  await page.keyboard.press('Enter')
  await page.click('[data-ask=above]')
  await expect(page.locator('#message')).toContainText(/tank/i)
  await expect(page.locator('#answer')).toContainText(/tank/i)
  await page.click('#resumeClue')
  await page.click('#pause')
  await page.getByRole('button', { name: 'Districts' }).click()
  await page.locator('.postcard').nth(1).click()
  await call.resume()
  await page.click('#receipt')
  await expect(page.locator('#panel')).toContainText(/0 calls/i)
  await expect(page.locator('#heat')).toHaveText('45 s')
  expect(calls).toBe(1)
}

export async function denied(page) {
  await configured(page)
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError') }
  })
  await timed(page)
  await page.click('#start')
  await open(page)
  await page.click('#mic')
  await expect(page.locator('#notice')).toContainText(/type instead/i)
  await expect(page.locator('input')).toHaveValue(draft)
  await finish(page)
}

export async function delayedGrant(page) {
  await configured(page)
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(resolve => {
      window.grant = () => resolve({ getTracks: () => [{ stop() { window.released = true } }] })
    })
  })
  await timed(page)
  await page.click('#start')
  await open(page)
  await page.click('#mic')
  await expect(page.locator('#notice')).toContainText(/allow/i)
  await page.clock.fastForward(9000)
  await page.locator('input').focus()
  await page.evaluate(() => window.grant())
  expect(await page.evaluate(() => window.released)).toBe(true)
  await expect(page.locator('input')).toHaveValue(draft)
  await expect(page.locator('#heat')).toHaveText('45 s')
  await finish(page)
}

async function record(page, transcript) {
  await page.click('#mic')
  await expect(page.locator('#mic')).toHaveText('Stop')
  await page.waitForTimeout(400) // Populate the real browser encoder from the synthetic device.
  const upload = await hold(page, 'hear', () => ({ json: { text: transcript } }))
  await page.click('#mic')
  const request = await upload.request
  expect(request.headers()['content-type']).toMatch(/^multipart\/form-data/)
  await expect(page.locator('#mic')).toHaveText('Cancel')
  return upload
}

export async function microphone(page) {
  await configured(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { async writeText(value) { window.shareText = value } },
    })
  })
  await timed(page)
  await page.click('#start')
  await open(page)
  const cancelled = await record(page, 'late speech')
  await page.click('#mic')
  await cancelled.resume()
  await expect(page.locator('#mic')).toHaveText('Voice')
  await expect(page.locator('input')).toHaveValue(draft)

  const interrupted = await record(page, 'interrupted speech')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  await expect(page.locator('#title')).toHaveText('Paused')
  await page.getByText('Restart order').click()
  await interrupted.resume()
  await page.click('#call')
  await expect(page.locator('input')).toHaveValue('')

  const speech = await record(page, 'If you see the tank, head to the baker.')
  await speech.resume()
  await expect(page.locator('input')).toHaveValue(/head to the baker\./)
  await expect(page.locator('#notice')).toContainText(/check the transcript/i)
  await expect(page.locator('#heat')).toHaveText('45 s')
  await page.fill('input', draft)
  const call = await hold(page, 'interpret', movement)
  await page.keyboard.press('Enter')
  expect((await call.request).postDataJSON().message).toBe(draft)
  await call.resume()
  await expect(page.locator('#message')).toContainText(/bakery/i)
  await expect(page.locator('#status')).toHaveText('Live radio')
  await expect(page.locator('#limits')).toContainText(/1 call/i)
  await walk(page, 'a'.repeat(14) + 'ww')
  await page.click('#share')
  await expect(page.locator('#share')).toHaveText(/copied/i)
  const { share, saved } = await page.evaluate(() => ({
    share: window.shareText, saved: JSON.stringify(localStorage),
  }))
  expect(share).toContain('Delivered')
  expect(saved).toContain('im-outside.progress')
  expect(share + saved).not.toMatch(/if you see|speech|baker/i)
}


export async function clueDismissal(page) {
  await page.setViewportSize({ width: 640, height: 360 })
  await timed(page)
  await page.click('#start')
  const back = page.locator('#resumeClue')
  await page.keyboard.press('q')
  await page.locator('[data-ask=above]').focus()
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(back).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(back).toBeHidden()

  for (const slot of ['sound', 'facing']) {
    await page.tap('#call')
    const b = await page.locator('[data-ask=' + slot + ']').boundingBox()
    const x = Math.round(b.x + b.width / 2), y = Math.round(b.y + b.height / 2)
    await page.touchscreen.tap(x, y)
    // Both buttons overlap the replacement card's exit at this size.
    expect(await page.evaluate(([x,y]) => document.elementFromPoint(x,y)?.id, [x,y])).toBe('resumeClue')
    await page.clock.fastForward(100)
    await page.touchscreen.tap(x + 2, y)
    await expect(back).toBeVisible()
    if (slot === 'sound') {
      await page.clock.fastForward(400)
      await page.touchscreen.tap(x, y)
    } else await back.evaluate(button => button.click())
    await expect(back).toBeHidden()
  }
  await expect(page.locator('#heat')).toHaveText('39 s')
  await expect(page.locator('#limits')).toContainText('3 calls')
}

// The Bazaar is the first place where the destinations can look like clues.
// Revisit that screen with no sound and verify the answer survives the return.
export async function clues(page) {
  const time = Date.parse('2026-12-22T12:00:00Z')
  await page.clock.install({ time: new Date(time) })
  await page.goto('/')
  await page.click('.sound')
  await page.click('#districts')
  // Pin quickOrder to the first food cart rather than one of the Shop 7 starts.
  await page.evaluate(() => { Math.random = () => 0 })
  await page.locator('.postcard').nth(1).click()
  await expect(page.locator('#loading')).toBeHidden({timeout:15000})
  await page.clock.pauseAt(new Date(time + 60_000))
  await expect(page.locator('#message')).toContainText(/food cart/i)
  await page.tap('#call')
  await expect(page.locator('#title')).toHaveText('Ask your rider')
  await expect(page.locator('#panel')).not.toContainText(/Laundry|Bike repair/i)
  await expect(page.locator('[data-ask]')).toHaveCount(5)
  await page.tap('#sendRider')
  await expect(page.locator('#title')).toContainText('Send your rider')
  await expect(page.locator('[data-ask]')).toHaveCount(0)
  await expect(page.locator('.turns')).toContainText('Laundry')
  await expect(page.locator('.turns')).toContainText('Bike repair')
  await page.tap('#moreCall')
  await expect(page.locator('#heat')).toHaveText('45 s')
  const slots = ['above', 'across', 'beside', 'sound', 'facing']
  for (const [index, name] of slots.entries()) {
    if (index) await page.tap('#call')
    const button = page.locator('[data-ask=' + name + ']')
    const question = await button.innerText()
    await button.tap()
    await expect(page.locator('#title')).toHaveText('New clue')
    await expect(page.locator('.asked')).toHaveText(question)
    await expect(page.locator('.saved')).toContainText('Saved to Clues')
    const answer = await page.locator('#answer p').textContent()
    expect(answer.length).toBeGreaterThan(3)
    await expect(page.locator('#message')).toHaveText(answer)
    await expect(page.locator('#resumeClue')).toBeFocused()
    await page.clock.fastForward(10_000)
    await expect(page.locator('#heat')).toHaveText(43 - index * 2 + ' s')
    await page.tap('#resumeClue')
    await expect(page.locator('#receipt')).toHaveClass(/fresh/)
    await page.tap('#receipt')
    await expect(page.locator('#receipt')).not.toHaveClass(/fresh/)
    await expect(page.locator('#panel')).toContainText(question)
    await expect(page.locator('#panel')).toContainText(answer.slice(0,-1))
    await page.tap('#close')
  }
  await page.tap('#call')
  await page.fill('input', 'What do you hear?')
  await page.locator('input').press('Enter')
  await expect(page.locator('#title')).toHaveText('New clue')
  await expect(page.locator('#answer')).toContainText(/ticking|bell/i)
  await page.getByRole('button', { name:'Guide rider',exact:true }).click()
  await expect(page.locator('.turns')).toBeVisible()
  await expect(page.locator('#heat')).toHaveText('33 s')
}
