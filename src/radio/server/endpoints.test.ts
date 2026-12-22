import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { orders } from '../../world/orders.js'
import { maxAudio } from '../rules.js'

const origin = 'https://test.invalid'
const order = orders[0]
const stop = order.map.stops.find(s => s.id === order.start)!
const request = {
  orderId: order.id, version: order.map.version, stop: stop.id, facing: stop.facing,
  revision: 0, turnId: 'sample', message: "What's above you?",
}
const ask = { intent: 'ASK', fact: 'above', test: 'ALWAYS', landmark: 'NONE', ifTrue: 'HOLD', ifFalse: 'HOLD', reason: 'CLEAR' }
const reply = () => Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(ask) } }] })
const upstream = vi.fn<typeof fetch>()
let radio: typeof import('../index.js')
let text: typeof import('../../../api/interpret.js').POST
let speech: typeof import('../../../api/hear.js').POST

function post(body: BodyInit, extra: Record<string, string> = {}) {
  const headers = new Headers({ Origin: origin, 'X-Turn-Id': 'sample', ...extra })
  if (typeof body === 'string') headers.set('Content-Type', 'application/json')
  const init = { method: 'POST', headers, body, duplex: 'half' }
  return new Request(origin + '/api/interpret', init)
}

beforeEach(async () => {
  vi.resetModules()
  upstream.mockReset()
  vi.stubGlobal('fetch', upstream)
  vi.stubEnv('GROQ_API_KEY', 'unit-test')
  radio = await import('../index.js')
  text = (await import('../../../api/interpret.js')).POST
  speech = (await import('../../../api/hear.js')).POST
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

function routeBrowser() {
  vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
    if (!path.startsWith('/api/')) return upstream(path, init)
    const headers = new Headers(init.headers)
    headers.set('Origin', origin)
    return (path === '/api/interpret' ? text : speech)(new Request(origin + path, { ...init, headers }))
  })
}

test('browser and handler agree on the payload, expose only the current view, and reject duplicates', async () => {
  routeBrowser()
  upstream.mockResolvedValueOnce(reply())
  const result = await radio.interpret(request)
  expect(result).toEqual({ revision: 0, turnId: request.turnId, decision: { action: 'call', ask: 'above' } })
  const [path, init] = upstream.mock.calls[0]
  expect(path).toBe('https://api.groq.com/openai/v1/chat/completions')
  const payload = JSON.parse(String(init?.body))
  expect(payload.response_format.json_schema.strict).toBe(true)
  expect(payload.messages[0].content).toContain(stop.facts.above)
  expect(payload.messages[0].content).not.toContain('"spawn"')
  expect(payload.messages[1]).toEqual({ role: 'user', content: request.message })
  expect(await radio.interpret(request)).toBeNull()
  expect(upstream).toHaveBeenCalledTimes(1)
})

test('server rejects wrong origin, transport, oversized body, untrusted state and missing key', async () => {
  const data = JSON.stringify(request)
  expect((await text(post(data, { Origin: 'https://other.invalid' }))).status).toBe(403)
  expect((await text(new Request(origin))).status).toBe(405)
  expect((await text(post(new FormData()))).status).toBe(415)
  expect((await text(post(data + ' '.repeat(3000)))).status).toBe(413)
  for (const patch of [{ message: 'x'.repeat(141) }, { prompt: 'extra' }, { revision: -1 }, { turnId: '' }]) {
    expect((await text(post(JSON.stringify({ ...request, ...patch })))).status).toBe(400)
  }
  for (const patch of [{ version: -1 }, { stop: 'unknown' }, { orderId: 'unknown' }]) {
    expect((await text(post(JSON.stringify({ ...request, ...patch })))).status).toBe(409)
  }
  vi.stubEnv('GROQ_API_KEY', '')
  expect((await text(post(data))).status).toBe(503)
  expect(upstream).not.toHaveBeenCalled()
})

test('one pending request per client and Retry-After cooldown even across different turn IDs', async () => {
  upstream.mockResolvedValueOnce(new Response('private upstream error', { status: 429, headers: { 'Retry-After': '9' } }))
  const first = text(post(JSON.stringify(request)))
  const next = () => text(post(JSON.stringify({ ...request, turnId: 'next' })))
  expect((await next()).status).toBe(429)
  const response = await first
  expect(response.headers.get('Retry-After')).toBe('9')
  expect(await response.json()).toEqual({ status: 'busy' })
  expect((await next()).status).toBe(429)
  expect(upstream).toHaveBeenCalledTimes(1)
})

test('reject stale, malformed and cancelled replies', async () => {
  const data = { turnId: request.turnId, revision: 0, decision: { action: 'honk' } }
  for (const patch of [{ turnId: 'older' }, { revision: 1 }, { decision: { action: 'honk', to: 'x' } }]) {
    upstream.mockResolvedValueOnce(Response.json({ ...data, ...patch }))
    expect(await radio.interpret(request)).toBeNull()
  }
  expect(await radio.interpret(request, AbortSignal.abort())).toBeNull()
  expect(await radio.interpret(request, undefined, 0)).toBeNull()
  expect(upstream).toHaveBeenCalledTimes(3)
  upstream.mockImplementationOnce((_input, init) => new Promise((_resolve, reject) =>
    init?.signal?.addEventListener('abort', () => reject(new Error('timeout')))))
  expect(await radio.interpret(request, undefined, 10)).toBeNull()
})

// Synthetic metadata for format checks. No recorded audio is stored.
test.each([
  ['webm', [new Uint8Array([26, 69, 223, 163]), 'webm', 'A_OPUS', new Uint8Array(64)]],
  ['ogg', ['OggS', new Uint8Array(24), 'OpusHead', 'OggS', new Uint8Array(64)]],
  ['mp4', [new Uint8Array([0, 0, 0, 32]), 'ftypisom', 'soun', 'mp4a', 'mdat', new Uint8Array(64)]],
] as const)('voice preview keeps the %s format and makes a single transcription request', async (ext, bytes) => {
  routeBrowser()
  upstream.mockResolvedValueOnce(Response.json({ text: '  hello\nthere ' }))
  expect(await radio.hear(new Blob([...bytes], { type: 'audio/' + ext }))).toBe('hello there')
  expect(upstream).toHaveBeenCalledTimes(1)
  const [path, init] = upstream.mock.calls[0]
  expect(path).toBe('https://api.groq.com/openai/v1/audio/transcriptions')
  const form = init?.body as FormData
  expect(form.get('model')).toBe('whisper-large-v3-turbo')
  expect((form.get('file') as File).name).toBe('call.' + ext)
})

test('audio rejects wrong magic, oversized files and extra fields before contacting provider', async () => {
  const data = new FormData()
  data.append('audio', new Blob(['fake'], { type: 'audio/webm' }), 'call.webm')
  expect((await speech(post(data))).status).toBe(415)
  data.set('audio', new Blob([new Uint8Array(maxAudio + 1)], { type: 'audio/webm' }), 'call.webm')
  expect((await speech(post(data))).status).toBe(413)
  data.set('audio', new Blob(['OggS'], { type: 'audio/ogg' }), 'call.ogg')
  data.append('url', 'https://test.invalid')
  expect((await speech(post(data))).status).toBe(400)
  expect(upstream).not.toHaveBeenCalled()
})

test('a signature alone or a video track cannot trigger a transcription', async () => {
  for (const [type, data] of [
    ['ogg', 'OggS'], ['mp4', '0000ftyp'], ['ogg', 'OggS' + ' '.repeat(128)],
    ['mp4', '0000ftypisomvide' + ' '.repeat(64) + 'sounmp4amdat'],
  ]) {
    const form = new FormData()
    form.append('audio', new Blob([data], { type: 'audio/' + type }), 'call.' + type)
    expect((await speech(post(form))).status).toBe(415)
  }
  expect(upstream).not.toHaveBeenCalled()
})

test('a provider cooldown also applies to a second client still uploading', async () => {
  let finish!: () => void
  const stream = new ReadableStream({
    start(controller) {
      finish = () => {
        controller.enqueue(new TextEncoder().encode(JSON.stringify({ ...request, turnId: 'second' })))
        controller.close()
      }
    },
  })
  const delayed = post(stream, { 'Content-Type': 'application/json', 'X-Forwarded-For': '192.0.2.5' })
  const slow = text(delayed)
  upstream.mockResolvedValueOnce(new Response(null, { status: 429 }))
  expect((await text(post(JSON.stringify(request)))).status).toBe(429)
  finish()
  expect((await slow).status).toBe(429)
  expect(upstream).toHaveBeenCalledOnce()
})

test('malformed and oversized provider responses are discarded before decoding', async () => {
  const valid = await reply().text()
  for (const [i, response] of [
    new Response(valid, { headers: { 'Content-Type': 'text/plain' } }),
    new Response(valid + ' '.repeat(65_536), { headers: { 'Content-Type': 'application/json' } }),
    new Response('private output', { headers: { 'Content-Type': 'application/json' } }),
  ].entries()) {
    upstream.mockResolvedValueOnce(response)
    const result = await text(post(JSON.stringify({ ...request, turnId: 'bad-' + i })))
    expect(result.status).toBe(502)
    expect(await result.json()).toEqual({ status: 'local' })
    expect(result.headers.get('Cache-Control')).toBe('no-store')
  }
})
