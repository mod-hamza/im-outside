import type { RadioReply, RadioRequest } from '../shared.js'
import { extension, legal, maxAudio, record, scene } from './rules.js'
export { relativeTurn } from './rules.js'
export { mock } from './mock.js'

const cooldown = { interpret: 0, hear: 0 }

async function post(stage: keyof typeof cooldown, body: string | FormData, signal?: AbortSignal, timeoutMs = 3000) {
  if (signal?.aborted || timeoutMs <= 0 || Date.now() < cooldown[stage]) return null
  if (typeof location !== 'undefined' && location.hostname.endsWith('.github.io')) return null
  const controller = new AbortController()
  const abort = () => controller.abort()
  const timer = setTimeout(abort, Math.min(3000, timeoutMs))
  signal?.addEventListener('abort', abort, { once: true })
  try {
    const response = await fetch('/api/' + stage, {
      method: 'POST', body, signal: controller.signal, mode: 'same-origin', redirect: 'error',
      headers: typeof body === 'string' ? { 'Content-Type': 'application/json' } : { 'X-Turn-Id': crypto.randomUUID() },
    })
    if (response.status === 429) {
      const wait = Number(response.headers.get('Retry-After')) || 60
      cooldown[stage] = Date.now() + wait * 1000
    }
    if (!response.ok) return null
    const result: unknown = await response.json()
    return controller.signal.aborted ? null : result
  } catch {
    return null
  } finally {
    signal?.removeEventListener('abort', abort)
    clearTimeout(timer)
  }
}

export async function interpret(request: RadioRequest, signal?: AbortSignal, timeoutMs?: number): Promise<RadioReply | null> {
  const view = scene(request)
  if (!view || !request.message.trim() || request.message.length > 140) return null
  const reply = await post('interpret', JSON.stringify(request), signal, timeoutMs)
  if (!record(reply, ['turnId', 'revision', 'decision']) || reply.turnId !== request.turnId
    || reply.revision !== request.revision || !legal(reply.decision, view.stop, request.facing, request.message)) return null
  return { turnId: reply.turnId, revision: reply.revision, decision: reply.decision }
}

export async function hear(audio: Blob, signal?: AbortSignal): Promise<string | null> {
  const ext = extension(audio.type)
  if (!ext || !audio.size || audio.size > maxAudio) return null
  const form = new FormData()
  form.append('audio', audio, 'call.' + ext)
  const data = await post('hear', form, signal)
  if (!record(data, ['text']) || typeof data.text !== 'string' || data.text.length > 140) return null
  return data.text.trim() || null
}
