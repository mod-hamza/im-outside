/* global console, document, DOMException, innerHeight, innerWidth, localStorage, window */
import { expect } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true }).click()
const heat = (page, value) => expect(page.locator('#heat')).toHaveText(value + ' s')
const delivered = page => expect(page.locator('#outcome')).toHaveText(/delivered hot/i)

export async function timed(page, time = Date.parse('2026-12-22T12:00:00Z'), path = '/?view=2d') {
  await page.clock.install({ time: new Date(time - 60_000) })
  await page.clock.pauseAt(new Date(time))
  await page.goto(path)
}

// Production pauses on a frame over 1.5 s. Advance in smaller steps for
// deliberate motion, and use larger jumps only to test the pause itself.
async function advance(page, ms) {
  while (ms > 0) {
    await page.clock.fastForward(Math.min(ms, 1000))
    ms -= 1000
  }
}

export async function walk(page, keys, rideMs = 0) {
  for (const segment of keys.match(/(.)\1*/g)) {
    await page.keyboard.down(segment[0])
    await advance(page, Math.round(1000 * segment.length / 3))
    await page.keyboard.up(segment[0])
  }
  const arrive = Math.max(0, rideMs - Math.round(keys.length * 1000 / 3))
  await advance(page, arrive + 300)
  await delivered(page)
}

export async function keyboard(page) {
  await timed(page)
  await page.locator('#start').focus()
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(page.locator('#street')).toBeFocused()
  const note = page.locator('#hint.firstWalk')
  await expect(note).toContainText('Find your rider')
  await expect(note).toContainText('Hold Shift to run')
  await page.clock.fastForward(4999)
  await expect(note).toBeVisible()
  await page.clock.fastForward(1)
  await expect(note).toHaveCount(0)
  await heat(page, 45)
  await page.keyboard.press('h')
  await expect(page.locator('#message')).toHaveText(/very close/i)
  await page.keyboard.press('q')
  await expect(page.locator('#mic')).toBeDisabled()
  await page.click('[data-ask=above]')
  await heat(page, 43)
  await expect(page.locator('#resumeClue')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('g')
  await page.click('[data-turn="0"]')
  const reminder = page.locator('#runTo')
  await expect(reminder).toBeVisible()
  await expect(reminder).toHaveText('Run to Bakery too!')
  await expect(reminder).toHaveCSS('pointer-events', 'none')
  await page.click('#receipt')
  await expect(page.locator('#panel s')).toHaveText(/tank/i)
  await page.keyboard.press('Escape')
  await page.click('#pause')
  await button(page, 'Restart order')
  await page.context().setOffline(true)
  await page.keyboard.press('Enter')
  await page.fill('input', 'turn right')
  await page.keyboard.press('Enter')
  await expect(page.locator('#message')).toHaveText(/bakery/i)
  await expect(reminder).toBeHidden()
  await page.keyboard.press('g')
  await expect(page.locator('#message')).toHaveText(/on my way/i)
  await walk(page, 'a'.repeat(14) + 'ww')
  await expect(page.locator('#medal')).toHaveText(/★★★.*1 call/i)
  await expect(page.locator('#stats')).toHaveText(/2 tiles apart.*30 to walk/i)
  await expect(page.locator('#legend')).toBeVisible()
  await page.keyboard.press('r')
  await heat(page, 45)
  await expect(note).toHaveCount(0)
  await expect(page.locator('#limits')).toHaveText(/0 calls.*horn ready/i)
  await page.click('#receipt')
  await expect(page.locator('#panel')).not.toContainText('tank')
  await page.click('#close')
  await page.context().setOffline(false)
  await page.reload()
  await page.click('#districts')
  await expect(page.locator('.postcard').first()).toContainText('3 ★')
}

// Physical map tiles projected onto the visible 2D camera. Allow the camera to
// stop tracking at the left boundary, where the bakery is no longer centered.
async function streetPoint(page, playerX, x, y) {
  return page.locator('#street').evaluate((canvas, [playerX, x, y]) => {
    const rect = canvas.getBoundingClientRect()
    const left = Math.max(0, playerX * 16 + 8 - canvas.width / 2)
    const top = 14 * 16 + 2 - canvas.height / 2
    return [rect.x + (x * 16 + 8 - left) * rect.width / canvas.width,
      rect.y + (y * 16 + 8 - top) * rect.height / canvas.height]
  }, [playerX, x, y])
}

export async function touch(page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Disabled', 'SecurityError') } })
  })
  await page.goto('/?view=2d')
  await page.tap('#start')
  await page.context().setOffline(true)
  await page.tap('#guide')
  await page.tap('[data-turn="0"]')
  // This delivery uses real elapsed time. Let each walking leg finish before
  // reading the new camera position. No internal game state or test hooks.
  await page.touchscreen.tap(...await streetPoint(page, 20, 12, 14))
  await page.waitForTimeout(3000)
  await page.touchscreen.tap(...await streetPoint(page, 12, 6, 14))
  await page.waitForTimeout(2300)
  await page.touchscreen.tap(...await streetPoint(page, 6, 6, 12))
  await delivered(page)
  await expect(page.locator('#best')).toHaveText(/new best/i)
  await page.tap('#retry')
  await heat(page, 45)
}

export async function mouse(page) {
  await timed(page)
  await page.click('#levels')
  await expect(page.getByLabel('Level 2, 0 stamps')).toBeDisabled()
  await page.getByLabel('Level 1, 0 stamps').click()
  await page.click('#guide')
  await page.click('[data-turn="0"]')
  for (const [playerX, x, y, ms] of [[20, 12, 14, 3000], [12, 6, 14, 2300], [6, 6, 12, 1100]]) {
    await page.mouse.click(...await streetPoint(page, playerX, x, y))
    await advance(page, ms)
  }
  await delivered(page)
  await page.click('#next')
  await expect(page.locator('#mode')).toContainText('Level 2')
  await page.click('#pause')
  await button(page, 'Levels')
  await expect(page.getByLabel('Level 1, 3 stamps')).toBeEnabled()
  await expect(page.getByLabel('Level 2, 0 stamps')).toBeEnabled()
  await expect(page.getByLabel('Level 3, 0 stamps')).toBeDisabled()
  await button(page, 'Theme · Dusk')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'mint')
}

export async function photo(page) {
  await timed(page)
  await page.click('#start')
  await page.click('#call')
  await page.click('#photo')
  await heat(page, 43)
  const image = page.getByRole('img', { name: /rider beside.*tank/i })
  await expect(image).toBeVisible()
  await page.click('#close')
  await page.click('#receipt')
  await expect(image).toBeVisible()
  await expect(page.locator('#panel')).toContainText('1 call')
  await page.click('#close')
  await page.click('#guide')
  await page.click('[data-turn="0"]')
  await page.click('#receipt')
  await expect(page.locator('#panel s')).toContainText(/tank/i)
  await page.click('#close')
  await page.click('#pause')
  await button(page, 'Restart order')
  await page.click('#receipt')
  await expect(image).toHaveCount(0)
}

export async function loss(page) {
  await page.addInitScript(() => localStorage.setItem('im-outside.progress.v1', '{broken'))
  await timed(page)
  await page.click('#start')
  await page.keyboard.down('ArrowUp')
  await advance(page, 2100)
  await page.keyboard.up('ArrowUp')
  await heat(page, 43)
  await page.keyboard.press('Escape')
  await expect(page.locator('#title')).toHaveText('Paused')
  await page.clock.fastForward(60_000)
  await button(page, 'Continue')
  await page.clock.fastForward(2000)
  await expect(page.locator('#title')).toHaveText('Paused')
  await button(page, 'Continue')
  await heat(page, 43)
  await page.click('#call')
  await page.clock.fastForward(60_000)
  await page.click('#close')
  await heat(page, 43)
  await advance(page, 42_800)
  await heat(page, 1)
  await page.clock.fastForward(200)
  await expect(page.locator('#outcome')).toHaveText(/food got cold/i)
  await expect(page.locator('#medal')).toHaveText(/☆☆☆.*45\.0 s/i)
  await page.click('#retry')
  await heat(page, 45)

  // Exact seconds must agree across the HUD, screen reader and final call.
  await page.keyboard.down('ArrowLeft')
  await advance(page, 1000)
  await page.keyboard.up('ArrowLeft')
  await advance(page, 34_000)
  await heat(page, 10)
  await expect(page.locator('#live')).toHaveText('10 seconds left')
  await advance(page, 5000)
  await heat(page, 5)
  await expect(page.locator('#live')).toHaveText('5 seconds left')
  await advance(page, 3000)
  await heat(page, 2)
  await page.click('#snap')
  await expect(page.locator('#live')).toContainText('Food got cold. 0 of 3 stamps')
  await expect(page.locator('#sheet')).not.toBeVisible()
}

async function startDaily(page) {
  await page.click('#daily')
  await button(page, 'Start daily')
  await expect(page.locator('#loading')).toBeHidden({ timeout: 15000 })
  await heat(page, 40)
}

export async function daily(page, vite) {
  await timed(page, Date.parse('2026-12-26T23:59:59Z'))
  await startDaily(page)
  const { orders } = await vite.ssrLoadModule('/src/world/orders.ts')
  const { dailyOrder } = await vite.ssrLoadModule('/src/progress/orders.ts')
  const { order } = dailyOrder(orders, Date.parse('2026-12-26T00:00:00Z'))
  await expect(page.locator('#message')).toHaveText(order.opening)
  await page.click('#horn')
  await page.click('#horn')
  await expect(page.locator('#message')).toContainText(/one horn/i)
  await page.click('#call')
  await page.click('[data-ask=above]')
  await heat(page, 38)
  await expect(page.locator('#title')).toHaveText('New clue')
  await expect(page.locator('#panel button')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await advance(page, 2100)
  await page.click('#pause')
  await button(page, 'Restart order')
  await button(page, 'Keep playing')
  await page.click('#guide')
  await expect(page.locator('#message')).toContainText(/daily call used/i)
  await expect(page.locator('#limits')).toContainText(/calls 0\/1.*horns 0\/1/i)
  await expect(page.locator('#mode')).toContainText('2026-12-26')
  await page.click('#pause')
  await button(page, 'Restart order')
  await button(page, 'Leave delivery')
  await heat(page, 40)
  await expect(page.locator('#mode')).toContainText('2026-12-26')
  await page.click('#pause')
  await button(page, 'Main menu')
  await startDaily(page)
  await expect(page.locator('#mode')).toContainText('2026-12-27')
}

// Independent breadth-first walk over the source data. Do not import the engine,
// alter the browser's run or expose the hidden stop to the game.
function route(order, destination = order.start) {
  const { grid, stops } = order.map
  const goal = stops.find(s => s.id === destination).pickup
  const queue = [{ ...order.spawn, keys: '' }]
  const seen = new Set()
  for (const { x, y, keys } of queue) {
    if (x === goal.x && y === goal.y) return keys
    for (const [key, dx, dy] of [['a',-1,0],['d',1,0],['w',0,-1],['s',0,1]]) {
      const col = x + dx, row = y + dy
      const id = col + ',' + row
      if (seen.has(id) || !['.', '='].includes(grid[row]?.[col])) continue
      seen.add(id)
      queue.push({ x: col, y: row, keys: keys + key })
    }
  }
  throw Error('No foot route for ' + order.id)
}

// Use one tab from first launch to final score. No draw calls, a stuck dialog
// or a silent switch to pixels should fail even when the simulation still wins.
export async function all3d(page, vite) {
  await page.addInitScript(() => {
    window.streetDraws = 0
    const gl = window.WebGL2RenderingContext?.prototype
    if (!gl) return
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = gl[name]
      gl[name] = function (...args) {
        if (this.canvas.id === 'depth') window.streetDraws++
        return draw.apply(this, args)
      }
    }
  })
  await allOrders(page, vite, true)
  await streets(page, vite, true)
  console.log('WebGL2 wins: 12 Daily, 40 side streets')
}

async function checkScene(page, order, result, sample = '') {
  if (result) await page.clock.fastForward(3200) // Let the route replay unfold.
  const canvas = page.locator('#game.spatial:not([inert]) #depth')
  await expect(canvas, order.id).toBeVisible()
  await expect(page.locator('#loading:visible, #sheet:visible, #street:visible, #home:visible'), order.id).toHaveCount(0)
  await expect(page.locator(result ? '#retry' : '#guide'), order.id).toBeVisible()
  const stale = result ? '#radio:visible, #hint:visible, #you:visible, #orbit:visible' : '#results:visible'
  await expect(page.locator(stale), order.id).toHaveCount(0)
  const calls = await canvas.evaluate(c => {
    const gl = c.getContext('webgl2')
    const count = window.streetDraws
    window.streetDraws = 0
    return gl && !gl.isContextLost() && gl.drawingBufferWidth && gl.drawingBufferHeight ? count : 0
  })
  expect(calls, order.id + ' WebGL2 draw calls').toBeGreaterThan(0)
  if (sample) await page.screenshot({ path: 'test-results/all3d/' + sample + '.png' })
}

export async function allOrders(page, vite, spatial = false) {
  const { orders } = await vite.ssrLoadModule('/src/world/orders.ts')
  const { dailyOrder } = await vite.ssrLoadModule('/src/progress/orders.ts')
  const start = Date.parse('2026-12-22T12:00:00Z')
  if (spatial) {
    expect(orders).toHaveLength(12)
    // Let the first dynamic import and its animation frame complete before
    // pausing. All following deliveries reuse the same WebGL context.
    await page.clock.install({ time: new Date(start - 60_000) })
    await page.goto('/')
  } else await timed(page, start)
  const done = new Set()
  for (let i = 0; i < orders.length * 2 && done.size < orders.length; i++) {
    const date = start + i * 86_400_000
    const { order, day } = dailyOrder(orders, date)
    if (done.has(order.id)) continue
    if (i) await page.clock.fastForward(date - await page.evaluate(() => Date.now()))
    await startDaily(page)
    if (spatial && !done.size) await page.clock.pauseAt(new Date(start))
    if (spatial) await checkScene(page, order, false, !done.size ? 'daily-start' : '')
    await expect(page.locator('#mode')).toContainText(day)
    await expect(page.locator('#district')).toHaveText(order.map.name)
    await expect(page.locator('#message')).toHaveText(order.opening)
    await walk(page, route(order))
    if (spatial) await checkScene(page, order, true, done.size === orders.length - 1 ? 'daily-replay' : '')
    await expect(page.locator('#next')).toBeHidden()
    await expect(page.locator('#medal')).toContainText(/0 calls/i)
    await page.click('#back')
    await page.click('#daily')
    await expect(page.locator('#panel')).toContainText(/first clear.*best/i)
    await page.click('#close')
    done.add(order.id)
  }
  expect(done.size).toBe(orders.length)
  console.log('Keyboard wins:', [...done].join(', '))
}

// Choose the quickest curb where both people can meet. Road paths may have
// multi-tile legs, so count their lengths rather than their waypoints.
function turn(order) {
  const stop = order.map.stops.find(s => s.id === order.start)
  const turns = stop.edges.map(({ to, path }, index) => {
    const keys = route(order, to)
    const tiles = path.slice(1).reduce((total, p, i) =>
      total + Math.abs(p.x - path[i].x) + Math.abs(p.y - path[i].y), 0)
    return { index, keys, rideMs: tiles * 250, time: Math.max(tiles / 4, keys.length / 3) }
  })
  return turns.sort((a, b) => a.time - b.time)[0]
}

export async function streets(page, vite, spatial = false) {
  const { generatedOrders } = await vite.ssrLoadModule('/src/world/generated/index.ts')
  if (spatial) expect(generatedOrders).toHaveLength(40)
  else await timed(page)
  await page.click('#districts')
  await page.click('#side')
  await expect(page.locator('[data-street]')).toHaveCount(generatedOrders.length)
  await page.click('[data-street="1"]')
  for (const [i, order] of generatedOrders.entries()) {
    await expect(page.locator('#mode')).toHaveText('Street ' + (i + 1))
    await expect(page.locator('#district')).toHaveText(order.map.name)
    if (spatial) await checkScene(page, order, false, i === 0 ? 'street-start' : '')
    const { index, keys, rideMs } = turn(order)
    await page.click('#guide')
    await page.click('[data-turn="' + index + '"]')
    if (spatial && i === 19) await page.screenshot({ path: 'test-results/all3d/meeting.png' })
    await walk(page, keys, rideMs)
    if (spatial) await checkScene(page, order, true, i === generatedOrders.length - 1 ? 'street-replay' : '')
    await expect(page.locator('#medal'), order.id).toContainText(/★★★.*1 call/i)
    await page.click('#next')
  }
  await expect(page.locator('#panel')).toContainText('40 / 40 deliveries')
}

export async function layouts(page) {
  await page.goto('/')
  await checkLayout(page, '#home')
  await page.click('#start')
  await expect(page.locator('#loading')).toBeHidden({ timeout: 15000 })
  await checkLayout(page, '#game')
  await page.click('#call')
  await checkLayout(page, '#sheet')
}

export async function checkLayout(page, step) {
  for (const [width, height] of [[360,640],[390,844],[412,915],[844,390],[768,1024],[1366,768],[1920,1080]]) {
    await page.setViewportSize({ width, height })
    const violations = await page.locator(step).evaluate(root => {
      const errors = []
      if (root.scrollWidth > root.clientWidth + 1) errors.push('horizontal overflow')
      for (const el of root.querySelectorAll('button, input, #street, #depth')) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height) continue
        if (root.id !== 'sheet' && el.tagName === 'BUTTON' && !el.disabled &&
            !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) {
          errors.push('obscured control ' + (el.id || el.innerText))
        }
        if (r.width < 44 || r.height < 44 || r.x < -1 || r.right > innerWidth+1 ||
            (root.id !== 'sheet' && (r.y < -1 || r.bottom > innerHeight+1))) {
          errors.push([el.id || el.innerText, r.x, r.y, r.width, r.height])
        }
      }
      return errors
    })
    expect(violations, width + '×' + height + ' ' + step).toEqual([])
  }
}
