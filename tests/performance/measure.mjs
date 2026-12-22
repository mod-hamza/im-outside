// Local production build only. Run from repository root after npm run build.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'

const flags = new Set(process.argv.slice(2))
const pick = options => {
  const selected = options.filter(name => flags.has(name))
  return selected.length ? selected : options
}
const profiles = {
  desktop: { viewport: { width: 1366, height: 768 } },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
}
const districts = ['Twin Gates', 'Night Bazaar', 'Platform Zero']
const openingChecks = { 'Night Bazaar': /Shop 7/, 'Platform Zero': /foot of the bridge/ }
const tasks = ['load', 'motion', 'retry']
const modes = ['3d', '2d']
for (const flag of flags) {
  assert.ok([...tasks, ...modes, ...Object.keys(profiles), ...districts].includes(flag), 'Unknown filter ' + flag)
}
const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const round = n => Math.round(n * 10) / 10
const quantile = (a, q) => a.slice().sort((x, y) => x - y)[Math.ceil(a.length * q) - 1]
const log = data => console.log(JSON.stringify(data))
const port = 5189
const host = '127.0.0.1'

// Keep timestamps in the browser's clock. Observe the game accepting movement
// by its hint disappearing. A following RAF allows the new frame to be submitted.
function observe() {
  const hint = document.getElementById('hint')
  const bench = window.bench = { movement: [], restarts: [], long: [] }
  let start = 0
  document.addEventListener('click', e => {
    if (e.target.closest('#retry') || e.target.textContent === 'Restart order') bench.restarts.push(e.timeStamp)
  }, true)
  function input(event) {
    if (hint.hidden || document.getElementById('game').hidden) return
    if (event.type === 'keydown' ? event.key.startsWith('Arrow') : event.target.matches('#depth,#street')) {
      start = event.timeStamp
    }
  }
  document.addEventListener('keydown', input, true)
  document.addEventListener('pointerdown', input, true)
  new MutationObserver(() => {
    if (!hint.hidden || !start) return
    const t = start
    const accepted = performance.now()
    start = 0
    requestAnimationFrame(() => {
      const at = performance.now()
      bench.movement.push({ at, accepted, latency: at - t })
    })
  }).observe(hint, { attributes: true, attributeFilter: ['hidden'] })
  new PerformanceObserver(list => {
    for (const item of list.getEntries()) bench.long.push([item.startTime, item.duration])
  }).observe({ type: 'longtask', buffered: true })
}

// Use a real key on desktop and tap a nearby walkable tile on the phone.
async function move({ page, mode, profile }, n, bounds) {
  if (profile === 'phone') {
    const surface = bounds || await page.locator(mode === '3d' ? '#depth' : '#street').boundingBox()
    const { x, y, width, height } = surface
    if (mode === '3d') {
      // Two tiles east. The road is viewed at an oblique angle.
      await page.touchscreen.tap(x + width / 2 + Math.min(width, height) * .25, y + height * .665)
    } else {
      await page.touchscreen.tap(x + width * .615, y + height * .54)
    }
  } else await page.keyboard.down('ArrowRight')
  await page.waitForFunction(n => window.bench.movement.length === n, n, { timeout: 5000 })
  if (profile === 'desktop') await page.keyboard.up('ArrowRight')
}

async function ready({ page, mode }) {
  await page.waitForFunction(() => !document.getElementById('game').hidden &&
    !document.getElementById('game').inert && document.getElementById('loading').hidden)
  const isDepth = await page.locator('#depth').isVisible()
  assert.equal(isDepth, mode === '3d', 'Unexpected renderer or automatic fallback')
  assert.equal(await page.locator('#hint').isVisible(), true, 'Order did not start idle')
}

// The four quick orders now start on different streets. Select the third
// order with one controlled draw in the card's click handler. Restore the
// browser RNG immediately so rendering, audio and later input stay untouched.
function selectThird(button) {
  button.addEventListener('click', () => {
    const random = Math.random
    Math.random = () => {
      Math.random = random
      return .625
    }
  }, { capture: true, once: true })
}

// Count requests still pending in the page, including the game's own loop.
// This instrumentation is only installed for the offline retry test.
function observeFrames() {
  const pending = new Set()
  const request = window.requestAnimationFrame.bind(window)
  const cancel = window.cancelAnimationFrame.bind(window)
  window.requestAnimationFrame = callback => {
    const id = request(t => {
      pending.delete(id)
      callback(t)
    })
    pending.add(id)
    return id
  }
  window.cancelAnimationFrame = id => {
    pending.delete(id)
    cancel(id)
  }
  window.pendingFrames = () => pending.size
}

async function visit({ profile, mode, task, district }, test) {
  const browser = await chromium.launch({ executablePath })
  try {
    const context = await browser.newContext(profiles[profile])
    const page = await context.newPage()
    if (task === 'retry') await page.addInitScript(observeFrames)
    const session = await context.newCDPSession(page)
    const issues = []
    page.on('pageerror', e => issues.push(e.message))
    page.on('requestfailed', r => issues.push(new URL(r.url()).pathname))
    await session.send('Network.enable')
    await session.send('Network.setCacheDisabled', { cacheDisabled: true })
    if (task === 'load') {
      await session.send('Network.emulateNetworkConditions', {
        offline: false, latency: 60, downloadThroughput: 10e6 / 8, uploadThroughput: 4e6 / 8,
      })
    }
    const ctx = { page, session, profile, mode }
    const path = mode === '3d' ? '/' : '/?view=2d'
    await page.goto('http://' + host + ':' + port + path)
    await page.evaluate(observe)
    if (district && district !== districts[0]) {
      await page.locator('#districts').click()
      const card = page.locator('.postcard').filter({ hasText: district })
      await card.evaluate(selectThird)
      await card.click()
    } else if (profile === 'phone') await page.locator('#start').tap()
    else await page.locator('#start').click()
    await ready(ctx)
    if (district) assert.equal(await page.locator('#district').textContent(), district)
    const data = await test(ctx)
    assert.deepEqual(issues, [])
    assert.equal(await page.locator('#depth').isVisible(), mode === '3d')
    return data
  } finally { await browser.close() }
}

async function load(ctx) {
  await move(ctx, 1)
  return ctx.page.evaluate(() => {
    const [{ at, latency }] = window.bench.movement
    const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
      .filter(r => r.startTime <= at)
    const sum = (list, key) => list.reduce((a, b) => a + b[key], 0)
    const js = entries.filter(r => new URL(r.name).pathname.endsWith('.js'))
    const bytes = sum(entries, 'transferSize')
    if (!bytes || !js.length) throw new Error('Missing network measurements')
    return {
      toMove: Math.round(at), input: Math.round(latency),
      wire: bytes, body: sum(entries, 'encodedBodySize'),
      js: sum(js, 'encodedBodySize'), rawJS: sum(js, 'decodedBodySize'),
      fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),
      files: entries.map(r => new URL(r.name).pathname),
    }
  })
}

async function liveObjects(session, constructor, predicate) {
  const objectGroup = 'snapshot'
  try {
    const { result } = await session.send('Runtime.evaluate', { expression: constructor + '.prototype', objectGroup })
    const { objects } = await session.send('Runtime.queryObjects', { prototypeObjectId: result.objectId, objectGroup })
    const count = await session.send('Runtime.callFunctionOn', {
      objectId: objects.objectId,
      functionDeclaration: 'function () { return this.filter(' + predicate.toString() + ').length }',
      returnByValue: true,
    })
    assert.equal(count.result.type, 'number')
    return count.result.value
  } finally { await session.send('Runtime.releaseObjectGroup', { objectGroup }) }
}

async function retry(ctx) {
  const { session, page, mode } = ctx
  await session.send('Network.emulateNetworkConditions', {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
  })
  const snapshots = []
  const bounds = await page.locator(mode === '3d' ? '#depth' : '#street').boundingBox()
  for (let n = 1; n <= 21; n++) {
    if (n > 1) {
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Restart order' }).click()
    }
    await move(ctx, n, bounds)
    if ([1, 11, 21].includes(n)) {
      await session.send('HeapProfiler.collectGarbage')
      const { usedSize } = await session.send('Runtime.getHeapUsage')
      const { nodes, jsEventListeners } = await session.send('Memory.getDOMCounters')
      const canvases = await liveObjects(session, 'HTMLCanvasElement', () => true)
      const tracks = await liveObjects(session, 'MediaStreamTrack', t => t.readyState === 'live')
      const frames = await page.evaluate(() => window.pendingFrames())
      snapshots.push({ retries: n - 1, usedSize, nodes, jsEventListeners, canvases, tracks, frames })
    }
  }
  const { restarts, movement } = await page.evaluate(() => window.bench)
  assert.equal(restarts.length, 20)
  const latency = movement.slice(1).map(item => item.latency)
  const retryToMove = restarts.map((t, i) => movement[i + 1].accepted - t)
  const metrics = a => [quantile(a, .5), quantile(a, .95), Math.max(...a)].map(round)
  return { snapshots, restart: metrics(retryToMove), input: metrics(latency) }
}

function monitorMotion(mode) {
  const samples = window.bench.motion = { walk: [], replay: [], backing: [], begin: 0, end: 0 }
  const results = document.getElementById('results')
  const sheet = document.getElementById('sheet')
  const canvas = document.getElementById(mode === '3d' ? 'depth' : 'street')
  let previous
  function size(now) {
    // Read the backing pixels only. Reading layout on each frame can alter timings.
    const { width, height } = canvas
    const last = samples.backing.at(-1)
    if (last?.width !== width || last?.height !== height) {
      samples.backing.push({ ms: Math.round(now - samples.begin), width, height })
    }
  }
  function sample() {
    const now = performance.now()
    if (sheet.open) {
      samples.paused = { gap: now - previous, visible: !document.hidden, content: sheet.innerText.slice(0, 30) }
      return
    }
    if (!results.hidden) samples.end ||= now
    if (!samples.end) size(now)
    const target = samples.end ? samples.replay : samples.walk
    target.push(now - previous)
    previous = now
    if (samples.end && now - samples.end > 3100) samples.done = true
    else requestAnimationFrame(sample)
  }
  document.addEventListener('keydown', () => {
    previous = samples.begin = performance.now()
    size(previous)
    requestAnimationFrame(sample)
  }, { once: true, capture: true })
}

// Move back and forth on traversable streets using actual browser key events.
// The same control sequence isolates rendering cost at both viewport sizes.
async function motion({ page, mode }) {
  const district = await page.locator('#district').textContent()
  const opening = await page.locator('#message').textContent()
  if (openingChecks[district]) assert.match(opening, openingChecks[district], 'Unexpected order')
  const keys = district === districts[2] ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']
  await page.evaluate(monitorMotion, mode)
  const start = performance.now()
  for (let step = 0; step < 36; step++) {
    const key = keys[step % 2]
    await page.keyboard.down(key)
    const remaining = start + (step + 1) * 1350 - performance.now()
    if (remaining > 0) await delay(remaining)
    // Keep the previous key down through the UI checks. Otherwise CDP
    // polling can leave the character idle during slow software frames.
    const ended = await page.locator('#results').isVisible()
    if (await page.locator('#sheet').isVisible()) {
      const details = await page.evaluate(() => {
        const s = window.bench.motion
        return { pause: s.paused, worstGap: Math.max(...s.walk), frames: s.walk.length }
      })
      assert.fail('Unexpected pause ' + JSON.stringify(details))
    }
    await page.keyboard.up(key)
    if (ended) break
  }
  await page.waitForFunction(() => window.bench.motion.done, null, { timeout: 7000 })
  assert.equal(await page.locator('#outcome').textContent(), 'Food got cold')
  const stats = await page.locator('#stats').textContent()
  const walked = Number(/You walked (\d+(?:\.\d+)?)/.exec(stats)?.[1])
  assert.ok(walked > 95, 'Expected sustained motion. ' + stats)
  const { motion: { walk, replay, backing, begin, end }, long } = await page.evaluate(() => window.bench)
  assert.ok(end - begin > 44000 && end - begin < 47000, 'Unexpected timer duration')
  function summary(a) {
    const ms = a.reduce((x, y) => x + y, 0)
    return {
      frames: a.length, fps: round(1000 * a.length / ms),
      median: round(quantile(a, .5)), p95: round(quantile(a, .95)),
      max: round(Math.max(...a)), over50: a.filter(t => t > 50).length,
    }
  }
  // Separate the opening 15 seconds from the sustained load after adaptation.
  let elapsed = 0
  const settled = walk.filter(ms => {
    elapsed += ms
    return elapsed - ms >= 15000
  })
  return {
    opening, walked, duration: round(end - begin), backing,
    walk: summary(walk), settled: summary(settled), replay: summary(replay),
    longTasks: long.filter(([at]) => at >= begin && at < end).length,
  }
}

const server = await preview({ preview: { host, port, strictPort: true, open: false } })
try {
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  const version = await chromium.launch({ executablePath })
  log({ version: version.version(), commit, date: new Date().toISOString(), profiles })
  await version.close()
  for (const task of pick(tasks)) {
    for (const mode of pick(modes)) for (const profile of pick(Object.keys(profiles))) {
      const cases = task === 'motion' ? pick(districts) : Array(task === 'load' ? 5 : 1).fill('Twin Gates')
      for (const [index, district] of cases.entries()) {
        const config = { task, mode, profile, district, run: index + 1 }
        log({ ...config, ...await visit(config, { load, motion, retry }[task]) })
      }
    }
  }
} finally { await server.close() }
