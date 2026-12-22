/* global AbortSignal, console, fetch, process, URL */
// node tests/browser/run.mjs [node|vite] [chromium|firefox|webkit] [test ...]
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { chromium, firefox, webkit, expect } from '@playwright/test'
import { createServer } from 'vite'
import { speakers, sprint, guide } from './sprint.mjs'
import { depth, skip, unavailable } from './depth.mjs'
import { keyboard, touch, mouse, photo, loss, daily, allOrders, streets, all3d, layouts } from './game.mjs'
import { clueDismissal, clues, transport, staleReply, microphone, delayedGrant, timeout, denied } from './radio.mjs'

const [, , mode = 'node', name = 'chromium', ...selected] = process.argv
if (!['node', 'vite'].includes(mode) || !['chromium', 'firefox', 'webkit'].includes(name)) {
  throw Error('Expected [node|vite] [chromium|firefox|webkit]')
}
const cases = [
  depth, skip, unavailable, keyboard, touch, mouse, photo, loss, daily, allOrders, streets, layouts,
  speakers, sprint, guide, clues, clueDismissal, transport, timeout, staleReply, denied, delayedGrant, microphone,
]
if (selected.includes('all3d')) {
  if (name !== 'chromium') throw Error('The all3d sweep requires Chromium with WebGL2')
  cases.push(all3d)
}
for (const selectedName of selected) {
  if (!cases.some(test => test.name === selectedName)) throw Error('Unknown test ' + selectedName)
}
const type = { chromium, firefox, webkit }[name]
const port = Number(process.env.BROWSER_PORT ?? 5194)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid BROWSER_PORT')
const baseURL = 'http://127.0.0.1:' + port
const vite = await createServer({
  logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, ws: false, middlewareMode: mode === 'node' },
})
let child, browser
const failures = []

async function check(test, options = {}) {
  const started = Date.now()
  const page = await browser.newPage({ baseURL, serviceWorkers: 'block', viewport: { width: 1366, height: 768 }, ...options })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.context().route('**/*', route => {
    const request = route.request()
    if (new URL(request.url()).origin === baseURL && request.method() === 'GET') return route.continue()
    errors.push('Unexpected external request or unmocked submission')
    return route.abort()
  })
  try {
    await test(page, vite)
    expect(errors).toEqual([])
    console.log('PASS', test.name, Date.now() - started + ' ms')
  } catch (error) {
    failures.push(test.name)
    await page.screenshot({ path: 'test-results/' + test.name + '.png' }).catch(() => {})
    console.error('FAIL', test.name, error.message, error.stack?.match(/at [^\n]*browser\/[^\n]+/)?.[0] ?? '')
  } finally {
    await page.context().close()
  }
}

try {
  if (mode === 'node') {
    const env = { ...process.env, PORT: String(port) }
    delete env.GROQ_API_KEY
    delete env.PUBLIC_ORIGIN
    child = spawn(process.execPath, ['server/dist/main.js'], { env, stdio: ['ignore', 'pipe', 'inherit'] })
    const [ready] = await once(child.stdout, 'data', { signal: AbortSignal.timeout(5000) })
    expect(ready.toString()).toContain('listening')
    expect(await (await fetch(baseURL + '/api/status')).json()).toEqual({ radio: 'local' })
  } else {
    await vite.listen()
  }
  const system = name === 'chromium' && !existsSync(type.executablePath()) && existsSync('/usr/bin/chromium')
  browser = await type.launch({
    executablePath: system ? '/usr/bin/chromium' : undefined,
    args: name === 'chromium' ? ['--use-fake-device-for-media-stream'] : [],
  })
  console.log(mode, name, browser.version())
  const phone = { hasTouch: true, viewport: { width: 390, height: 844 } }
  const options = {
    sprint: phone, clues: phone, clueDismissal: phone, guide: phone, depth: phone, touch: phone,
    daily: { timezoneId: 'America/Los_Angeles' },
    allOrders: { timezoneId: 'Asia/Dubai' },
    all3d: { ...phone, timezoneId: 'Asia/Dubai' },
    layouts: { reducedMotion: 'reduce' },
    microphone: { permissions: ['microphone'] },
  }
  for (const test of cases) {
    if (selected.length && !selected.includes(test.name)) continue
    if (test === microphone && name !== 'chromium') console.log('SKIP microphone requires Chromium synthetic audio')
    else await check(test, options[test.name])
  }
  if (failures.length) throw Error('Failed checks: ' + failures.join(', '))
} finally {
  await browser?.close()
  child?.kill()
  await vite.close()
}
