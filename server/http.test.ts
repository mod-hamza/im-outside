import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { orders } from '../src/world/orders'
import { publicOrigin } from './http'
import { createEngine } from '../src/engine'

const root = mkdtempSync(tmpdir() + '/outside-')
mkdirSync(root + '/assets')
for (const name of ['index.html', 'pin.svg', 'assets/main.js', 'assets/private.map']) {
  writeFileSync(root + '/' + name, name)
}
afterAll(() => rmSync(root, { recursive: true }))

// Capture only the provider transport. HTTP to the game server uses real sockets.
const upstream = vi.fn<typeof fetch>()
const order = orders[0]
const stop = order.map.stops.find(s => s.id === order.start)!
const message = (turnId = 'right') => JSON.stringify({
  orderId: order.id, version: order.map.version, stop: order.start, facing: stop.facing,
  turnId, revision: 0, message: 'Take your right',
})
function proposal(conditional = false) {
  const turn = { intent: 'GUIDE', test: 'ALWAYS', fact: 'NONE', landmark: 'NONE',
    ifTrue: 'E0', ifFalse: 'HOLD', reason: 'CLEAR' }
  if (conditional) { turn.test = 'VISIBLE'; turn.landmark = stop.facts.above }
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(turn) } }] })
}

let server: Server
let port: number
let origin: string
async function listen(proxy?: URL) {
  vi.resetModules() // Fresh quota counters for each isolated fixture.
  const { gameServer } = await import('./http')
  server = gameServer(proxy, root).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected TCP socket')
  port = address.port
  origin = 'http://127.0.0.1:' + port
}
beforeEach(() => {
  vi.stubEnv('GROQ_API_KEY', 'fixture')
  vi.stubGlobal('fetch', upstream.mockReset())
})
afterEach(async () => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  if (server?.listening) {
    server.close()
    await once(server, 'close')
  }
})

function http(path: string, body?: string | Buffer, extra: Record<string, string> = {}) {
  const headers = { origin, 'content-type': 'application/json', ...extra }
  const req = request({ hostname: '127.0.0.1', port, method: body ? 'POST' : 'GET', path, headers })
  if (body) req.write(body) // chunked, no Content-Length
  req.end()
  return once(req, 'response').then(async ([res]) => {
    let text = ''
    for await (const part of res) text += part
    return { status: res.statusCode, headers: res.headers, text }
  })
}
const call = (id?: string, headers?: Record<string, string>) => http('/api/interpret', message(id), headers)

test('serve only known assets and keep the preview usable without a key', async () => {
  vi.stubEnv('GROQ_API_KEY', '')
  await listen()
  expect((await http('/')).text).toBe('index.html')
  const asset = await http('/assets/main.js?cached')
  expect(asset.headers['cache-control']).toContain('immutable')
  expect(asset.headers['content-security-policy']).toContain("connect-src 'self'")
  for (const path of ['/assets/private.map', '/server/main.js', '/assets/../index.html']) {
    expect((await http(path)).status).toBe(404)
  }
  expect(JSON.parse((await http('/api/status')).text)).toEqual({ radio: 'local' })
  expect((await call()).status).toBe(503)
  expect(upstream).not.toHaveBeenCalled()
})

test('refuse wrong browser origins, host, method, MIME and oversized chunked requests', async () => {
  await listen()
  expect((await call(undefined, { origin: 'https://other.invalid' })).status).toBe(403)
  expect((await call(undefined, { host: 'other.invalid' })).status).toBe(403)
  expect((await http('/api/interpret')).status).toBe(405)
  expect((await call(undefined, { 'content-type': 'text/plain' })).status).toBe(415)
  expect((await http('/api/interpret', 'x'.repeat(4096))).status).toBe(413)
  expect(upstream).not.toHaveBeenCalled()
})

test('use socket identity for duplicate checks and one pending exchange', async () => {
  await listen()
  expect(JSON.parse((await http('/api/status')).text)).toEqual({ radio: 'configured' })
  let release!: (value: Response) => void
  upstream.mockReturnValueOnce(new Promise(resolve => { release = resolve }))
  const first = call()
  await vi.waitFor(() => expect(upstream).toHaveBeenCalledOnce())
  try {
    const parallel = await call('other', { 'x-real-ip': '192.0.2.1' })
    expect(parallel.status).toBe(429)
  } finally { release(proposal()) }
  const result = await first
  expect(JSON.parse(result.text).decision).toEqual({ action: 'call', to: 'bread' })
  expect(result.headers['cache-control']).toBe('no-store')
  expect((await call('right', { 'x-forwarded-for': '192.0.2.2' })).status).toBe(400)
  expect(upstream).toHaveBeenCalledOnce()
})

test('send only valid multipart audio to transcription and return an editable transcript', async () => {
  await listen()
  upstream.mockResolvedValueOnce(Response.json({ text: 'Take your right' }))
  const form = new FormData()
  // 20 ms of synthetic silence, generated with FFmpeg anullsrc and libopus.
  const silence = Buffer.from(
    'T2dnUwACAAAAAAAAAAAaS8FZAAAAAElgQ5ABE09wdXNIZWFkAQE4AYC7AAAAAABPZ2dTAAAAAAAAAAAA' +
    'ABpLwVkBAAAAT2UsgAE9T3B1c1RhZ3MMAAAATGF2ZjYxLjcuMTAzAQAAAB0AAABlbmNvZGVyPUxhdmM2' +
    'MS4xOS4xMDEgbGlib3B1c09nZ1MABPgEAAAAAAAAGkvBWQIAAADJNRc5AgMD+P/++P/+', 'base64')
  form.append('audio', new Blob([silence], { type: 'audio/ogg' }), 'call.ogg')
  const payload = new Response(form)
  const result = await http('/api/hear', Buffer.from(await payload.arrayBuffer()), {
    'content-type': payload.headers.get('content-type')!, 'x-turn-id': 'voice',
  })
  expect(JSON.parse(result.text)).toEqual({ text: 'Take your right' })
  expect(upstream.mock.calls[0][0]).toBe('https://api.groq.com/openai/v1/audio/transcriptions')
})

test('require a single trusted proxy IP and HTTPS, limit requests per address', async () => {
  expect(() => publicOrigin('http://example.invalid')).toThrow()
  expect(() => publicOrigin('https://example.invalid/path')).toThrow()
  const proxy = publicOrigin('https://example.invalid')!
  await listen(proxy)
  const headers = { origin: proxy.origin, host: proxy.host, 'x-forwarded-proto': 'https' }
  expect((await call('missing', headers)).status).toBe(403)
  const trusted = { ...headers, 'x-real-ip': '192.0.2.4' }
  expect((await call('plain', { ...trusted, 'x-forwarded-proto': 'http' })).status).toBe(403)
  upstream.mockImplementation(async () => proposal())
  for (let i = 0; i < 6; i++) expect((await call('p' + i, trusted)).status).toBe(200)
  const busy = await call('p6', trusted)
  expect(busy.status).toBe(429)
  expect(Number(busy.headers['retry-after'])).toBeGreaterThan(0)
  expect((await call('p6', { ...trusted, 'x-real-ip': '192.0.2.5' })).status).toBe(200)
  expect(upstream).toHaveBeenCalledTimes(7)
})

test('client disconnect cancels pending inference and releases the client slot', async () => {
  await listen()
  upstream.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
  }))
  const req = request({
    hostname: '127.0.0.1', port, method: 'POST', path: '/api/interpret',
    headers: { origin, 'content-type': 'application/json' },
  })
  req.on('error', () => { /* local connection closed deliberately */ })
  req.end(message('cancel'))
  await vi.waitFor(() => expect(upstream).toHaveBeenCalledOnce())
  req.destroy()
  await vi.waitFor(() => expect(upstream.mock.calls[0][1]?.signal?.aborted).toBe(true))
  upstream.mockResolvedValueOnce(proposal())
  expect((await call('fresh')).status).toBe(200)
})

test('a conditional provider fixture moves only the scooter under the real tank', async () => {
  await listen()
  upstream.mockImplementation(async () => proposal(true))
  for (const id of ['twin-intro', 'twin-fish']) {
    const game = createEngine(orders.find(o => o.id === id)!, 'daily')
    const state = game.state
    const reply = await http('/api/interpret', JSON.stringify({
      orderId: id, stop: state.stop, version: state.order.map.version,
      revision: state.revision, facing: state.facing, turnId: id,
      message: 'If you see a yellow drum overhead, turn right to the bakery. Otherwise wait.',
    }))
    expect(reply.status).toBe(200)
    const { decision } = JSON.parse(reply.text)
    if (decision.to) {
      expect(game.charge()).toBe(true)
      expect(game.turn(decision.to)).toBe(true)
    }
    game.tick(3.5, { x: 0, y: 0 })
    if (id === 'twin-intro') {
      expect(state.stop).toBe('bread')
      expect(state.rider).toEqual({ x: 6, y: 12 })
      expect(state.calls).toBe(1)
    } else {
      expect(decision).toEqual({ action: 'hold' })
      expect(state.stop).toBe('fish')
      expect(state.rider).toEqual({ x: 18, y: 14 })
    }
  }
})
