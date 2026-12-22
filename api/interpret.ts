import type { RadioRequest } from '../src/shared.js'
import { record, scene } from '../src/radio/rules.js'
import { endpoint, fail } from '../src/radio/server/proxy.js'
import { radioIntent } from '../src/radio/server/intent.js'

function valid(data: unknown): data is RadioRequest {
  return record(data, ['orderId', 'version', 'stop', 'facing', 'revision', 'turnId', 'message'])
    && typeof data.turnId === 'string' && typeof data.message === 'string'
    && data.message.trim().length > 0 && data.message.length <= 140
    && typeof data.revision === 'number' && Number.isSafeInteger(data.revision) && data.revision >= 0
    && typeof data.orderId === 'string' && typeof data.stop === 'string' && typeof data.version === 'number'
    && ['N', 'E', 'S', 'W'].some(d => d === data.facing)
}

export const POST = endpoint('chat/completions', 'application/json', 2048, async body => {
  const request: unknown = await body.json()
  if (!valid(request)) return fail(400)
  const view = scene(request)
  if (!view) return fail(409)
  const { turnId, revision, facing, message } = request
  const intent = radioIntent(view.map, view.stop, facing, message)
  return {
    id: turnId, body: intent.body,
    decode(result) {
      const decision = intent.decode(result)
      return decision && { turnId, revision, decision }
    },
  }
})
