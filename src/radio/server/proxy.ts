// Imported only by server entry points. Each warm instance has independent limits.
export interface Exchange {
  id: string
  body: string | FormData
  decode: (result: unknown) => unknown
}

type Stage = 'chat/completions' | 'audio/transcriptions'
const pending = new Set<string>()
const calls: { ip: string; stage: Stage; id: string; time: number }[] = []
const cooldown: Record<Stage, number> = { 'chat/completions': 0, 'audio/transcriptions': 0 }

function json(data: unknown, status = 200, headers?: Record<string, string>) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

export function fail(status: number) {
  return json({ status: status === 409 ? 'refresh' : 'local' }, status)
}

function busy(ms: number) {
  return json({ status: 'busy' }, 429, { 'Retry-After': String(Math.max(1, Math.ceil(ms / 1000))) })
}

function retryMs(value: string | null) {
  if (!value) return 60_000
  const delay = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now()
  return Number.isFinite(delay) ? Math.max(1000, delay) : 60_000
}

// Enforce the cap even for chunked uploads with no trustworthy Content-Length.
async function bounded(request: Request | Response, limit: number) {
  if (Number(request.headers.get('Content-Length')) > limit) return null
  const reader = request.body?.getReader()
  if (!reader) return null
  const bytes = new Uint8Array(limit)
  let offset = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) return new Response(bytes.subarray(0, offset), { headers: request.headers })
    if (offset + value.length > limit) {
      await reader.cancel()
      return null
    }
    bytes.set(value, offset)
    offset += value.length
  }
}

export function endpoint(stage: Stage, mime: string, limit: number,
  prepare: (body: Response, headers: Headers) => Promise<Exchange | Response>) {
  return async (request: Request): Promise<Response> => {
    const { headers } = request
    if (request.method !== 'POST') return fail(405)
    if (headers.get('Origin') !== new URL(request.url).origin) return fail(403)
    if (headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== mime) return fail(415)
    const key = process.env.GROQ_API_KEY?.trim()
    if (!key) return fail(503)
    const ip = headers.get('X-Forwarded-For')?.split(',').at(-1)?.trim() || 'local'
    if (pending.has(ip)) return busy(1000)
    if (cooldown[stage] > Date.now()) return busy(cooldown[stage] - Date.now())

    pending.add(ip)
    try {
      const body = await bounded(request, limit)
      if (!body) return fail(413)
      const job = await prepare(body, headers)
      if (job instanceof Response) return job
      if (!/^[\w:-]{1,100}$/.test(job.id)) return fail(400)
      // Another client may have received a 429 while this body was streaming.
      const time = Date.now()
      if (request.signal.aborted) return fail(400)
      if (cooldown[stage] > time) return busy(cooldown[stage] - time)
      while (calls.length && calls[0].time <= time - 60_000) calls.shift()
      const recent = calls.filter(c => c.stage === stage)
      const mine = recent.filter(c => c.ip === ip)
      if (mine.some(c => c.id === job.id)) return fail(400)
      if (mine.length >= 6) return busy(mine[0].time + 60_000 - time)
      if (recent.length >= 10) return busy(recent[0].time + 60_000 - time)
      calls.push({ ip, stage, id: job.id, time })
      return await send(stage, key, job, request.signal)
    } catch {
      return fail(400)
    } finally {
      pending.delete(ip)
    }
  }
}

async function send(stage: Stage, key: string, job: Exchange, signal: AbortSignal) {
  const auth = { Authorization: 'Bearer ' + key }
  try {
    const response = await fetch('https://api.groq.com/openai/v1/' + stage, {
      method: 'POST', body: job.body, redirect: 'error',
      headers: typeof job.body === 'string' ? { ...auth, 'Content-Type': 'application/json' } : auth,
      signal: AbortSignal.any([signal, AbortSignal.timeout(2700)]),
    })
    if (response.status === 429) {
      const ms = retryMs(response.headers.get('Retry-After'))
      cooldown[stage] = Math.max(cooldown[stage], Date.now() + ms)
      await response.body?.cancel()
      return busy(ms)
    }
    if (!response.ok || response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      await response.body?.cancel()
      return fail(response.ok ? 502 : 503)
    }
    const body = await bounded(response, 64 * 1024)
    if (!body) return fail(502)
    const result = job.decode(await body.json().catch(() => null))
    return result ? json(result) : fail(502)
  } catch {
    return fail(503)
  }
}
