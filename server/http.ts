import { readFileSync, readdirSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { isIP } from 'node:net'
import { extname } from 'node:path'
import { POST as interpret } from '../api/interpret.js'
import { POST as hear } from '../api/hear.js'
import { fail } from '../src/radio/server/proxy.js'

export function publicOrigin(value?: string) {
  if (value === undefined) return
  let url: URL
  try { url = new URL(value) } catch { throw new Error('Invalid PUBLIC_ORIGIN') }
  if (url.protocol !== 'https:' || url.origin !== value) {
    throw new Error('PUBLIC_ORIGIN must be a canonical HTTPS origin without a trailing slash')
  }
  return url
}

const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2',
}))

// Resolve the small, trusted build once. User input never becomes a filesystem path.
function assets(root: string) {
  const files = new Map<string, { type: string; data: Buffer }>()
  function add(path: string) {
    const type = types.get(extname(path))
    if (type) files.set(path, { type, data: readFileSync(root + path) })
  }
  add('/index.html')
  add('/pin.svg')
  for (const entry of readdirSync(root + '/assets', { withFileTypes: true })) {
    if (entry.isFile()) add('/assets/' + entry.name)
  }
  return files
}

async function send(res: ServerResponse, reply: Response) {
  const data = await reply.arrayBuffer()
  if (res.destroyed) return
  res.writeHead(reply.status, Object.fromEntries(reply.headers))
  res.end(Buffer.from(data))
}

// Let the radio handler enforce the body limit while streaming. On overflow,
// cancel just the iterator so the handler can still send its 413 response.
function upload(req: IncomingMessage) {
  const source = req.iterator({ destroyOnReturn: false })
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const chunk = await source.next()
      if (chunk.done) controller.close()
      else controller.enqueue(chunk.value)
    },
    async cancel() { await source.return?.() },
  }, { highWaterMark: 0 })
}

const policy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "connect-src 'self'", "img-src 'self' data: blob:", "font-src 'self'",
  "media-src 'self' blob:", "object-src 'none'", "base-uri 'none'",
  "frame-ancestors 'none'", "form-action 'self'",
].join('; ')

export function gameServer(proxy?: URL, root = 'dist') {
  const files = assets(root)
  async function route(req: IncomingMessage, res: ServerResponse) {
    const origin = proxy ?? new URL('http://127.0.0.1:' + req.socket.localPort)
    const path = req.url?.split('?')[0] ?? ''
    const ip = proxy ? req.headers['x-real-ip'] : req.socket.remoteAddress
    if (req.headersDistinct.host?.length !== 1 || req.headers.host !== origin.host ||
        (proxy && req.headers['x-forwarded-proto'] !== 'https') ||
        typeof ip !== 'string' || !isIP(ip)) return send(res, fail(403))

    const handler = path === '/api/interpret' ? interpret : path === '/api/hear' ? hear : null
    if (handler) {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        return send(res, fail(405))
      }
      const headers = new Headers({ 'X-Forwarded-For': ip })
      for (const name of ['origin', 'content-type', 'content-length', 'x-turn-id']) {
        const values = req.headersDistinct[name]
        if (values && values.length !== 1) return send(res, fail(400))
        if (values) headers.set(name, values[0])
      }
      const client = new AbortController()
      res.once('close', () => { if (!res.writableEnded) client.abort() })
      const init = { method: 'POST', headers, body: upload(req), signal: client.signal, duplex: 'half' }
      const reply = await handler(new Request(origin.origin + path, init))
      if (!req.complete) res.shouldKeepAlive = false
      return send(res, reply)
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD')
      return send(res, fail(405))
    }
    if (path === '/api/status') {
      const radio = process.env.GROQ_API_KEY?.trim() ? 'configured' : 'local'
      return send(res, Response.json({ radio }))
    }
    const file = files.get(path === '/' ? '/index.html' : path)
    if (!file) return send(res, fail(404))
    res.setHeader('Content-Type', file.type)
    res.setHeader('Content-Length', file.data.length)
    if (path.startsWith('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.end(file.data)
  }

  const server = createServer({
    maxHeaderSize: 8192, headersTimeout: 5000, requestTimeout: 10000,
    connectionsCheckingInterval: 1000, keepAliveTimeout: 5000,
  }, (req, res) => {
    res.setHeader('Content-Security-Policy', policy)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=()')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cache-Control', 'no-store')
    route(req, res).catch(() => {
      if (res.headersSent || res.destroyed) res.destroy()
      else { res.writeHead(500); res.end() }
    })
  })
  server.maxConnections = 128
  return server
}
