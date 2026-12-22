import type { Decision, Edge, Facing, RadioRequest, Stop } from '../shared.js'
import { orders } from '../world/orders.js'

export const slots = ['above', 'beside', 'across', 'sound', 'facing'] as const
const headings = ['N', 'E', 'S', 'W'] as const

export function heading(edge: Edge, arrival = false): Facing {
  const path = edge.path
  const i = arrival ? path.length - 2 : 0
  const a = path[i], b = path[i + 1]
  if (a.x !== b.x) return b.x > a.x ? 'E' : 'W'
  return b.y > a.y ? 'S' : 'N'
}

export function relativeTurn(edge: Edge, facing: Facing) {
  const offset = headings.indexOf(heading(edge)) - headings.indexOf(facing)
  return (['straight', 'right', 'back', 'left'] as const)[(offset + 4) % 4]
}

export function scene(request: RadioRequest) {
  const order = orders.find(o => o.id === request.orderId)
  if (!order || order.map.version !== request.version) return null
  const stop = order.map.stops.find(s => s.id === request.stop)
  if (!stop) return null
  const legalHeading = request.revision === 0
    ? order.start === stop.id && stop.facing === request.facing
    : order.map.stops.some(s => s.edges.some(e => e.to === stop.id && heading(e, true) === request.facing))
  return legalHeading ? { stop, map: order.map } : null
}

export function record(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k))
}

// Both sides check the final action. Only the game can commit it to the simulation.
export function legal(value: unknown, stop: Stop, facing: Facing, message: string): value is Decision {
  if (!value || typeof value !== 'object' || !('action' in value)) return false
  if (value.action !== 'call') {
    return record(value, ['action']) && ['hold', 'honk', 'clarify'].some(a => a === value.action)
  }
  if ('ask' in value && !slots.some(slot => slot === value.ask)) return false
  if (!('to' in value)) return record(value, ['action', 'ask'])
  if (!record(value, 'ask' in value ? ['action', 'ask', 'to'] : ['action', 'to'])) return false
  const edge = stop.edges.find(e => e.to === value.to)
  if (!edge || forbiddenMove.test(message) || !movementCue.test(message)) return false
  const text = message.toLowerCase()
  const mentioned = stop.edges.filter(e => text.includes(e.sign.toLowerCase()))
  if (mentioned.length && !mentioned.includes(edge)) return false
  const turn = relativeTurn(edge, facing)
  const commands = text.matchAll(/(?:^|\b(?:turn|take|go|head|your|bear|keep)\s+(?:a |the |your )?)(right|left|straight)\b/g)
  for (const [, direction] of commands) if (direction !== turn) return false
  return true
}

const forbiddenMove = /\b(?:never|not|don['’]?t|twice|thrice|two turns|then (?:turn|go|head|take))\b/i
const movementCue = /^(?:your )?(?:left|right|straight|back)\b|\b(?:turn|head|take|come|go|ride|move|follow|drive|towards?|swing|meet|continue|proceed|steer|veer|bear|pass|pull up)\b/i

export const maxAudio = 512 * 1024
export function extension(mime: string) {
  const type = mime.split(';')[0].toLowerCase().trim()
  if (type === 'audio/webm') return 'webm'
  if (type === 'audio/ogg') return 'ogg'
  if (type === 'audio/mp4') return 'mp4'
  return null
}
