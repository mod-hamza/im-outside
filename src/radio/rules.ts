import type { Decision, Edge, Facing, RadioRequest, Stop } from '../shared.js'
import { orders } from '../world/orders.js'
import { generatedOrders } from '../world/generated/index.js'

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
  const order = orders.find(o => o.id === request.orderId) ?? generatedOrders.find(o => o.id === request.orderId)
  if (!order || order.map.version !== request.version) return null
  const stop = order.map.stops.find(s => s.id === request.stop)
  if (!stop) return null
  // Departure and arrival each increment revision. Only a parked rider may answer.
  // Even a 45-second order cannot pay for more than 44 one-second directions.
  const { revision, facing } = request
  if (!Number.isInteger(revision) || revision < 0 || revision > 88 || revision % 2) return null
  if (!revision) return order.start === stop.id && stop.facing === facing ? { stop, map: order.map } : null

  let possible = new Set([order.start])
  for (let step = 2; step <= revision; step += 2) {
    const exits = order.map.stops.filter(s => possible.has(s.id)).flatMap(s => s.edges)
    possible = new Set(exits.filter(e => step < revision || heading(e, true) === facing).map(e => e.to))
  }
  return possible.has(stop.id) ? { stop, map: order.map } : null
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
  return !!edge && matchesMove(message, edge, stop, facing)
}

// Anchor explicit references in the street's own labels, including the aliases
// in the spoken tutorial. The model may select an exit, never invent a sign.
export function landmarkWords(text: string): string[] {
  return text.toLowerCase()
    .replace(/\b(?:drum|barrel|cistern)\b/g, 'tank')
    .replace(/\b(?:loaf|bread|baker)\b/g, 'bakery')
    .replace(/\b(?:cross|pharmacy)\b/g, 'clinic')
    .replace(/\b(?:laundrette|laundromat|washer|washing)\b/g, 'laundry')
    .replace(/\b(?:cycle|bicycle)\b/g, 'bike')
    .replace(/\b(ramp|number) one\b/g, '$1 1').replace(/\b(ramp|number) two\b/g, '$1 2')
    .match(/\b(?:tank|ladder|fish|shutter|wall|tea|bakery|clinic|bus|clock|cart|bike|wheel|laundry|market|awning|bell|suitcase|fan|newspaper|kiosk|taxi|ramp|footbridge|tracks|[0-9]+)\b/g) ?? []
}

const forbiddenMove = /\b(?:no|never|not|\w+n't|dont|wait|stay|hold|twice|thrice|two (?:turns|rights|lefts)|then (?:turn|go|head|take))\b/
const movementCue = /^(?:your )?(?:left|right|straight|back)\b|\b(?:turn|head|take|come|go|ride|move|follow|drive|towards?|swing|meet|continue|proceed|steer|veer|bear|pass|pull up)\b/
const question = /^(?:what|where|when|how|which|why|is|are|do|does|should|can (?:i|we|you (?:see|hear|tell)))\b/
const compass = { N: 'north', E: 'east', S: 'south', W: 'west' }

function matchesMove(message: string, edge: Edge, stop: Stop, facing: Facing) {
  const text = message.trim().toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ')
    .replace(/\b(?:your|my|the) head\b/g, '').replace(/\bstraight ahead\b/g, 'straight')
    .replace(/\b(?:otherwise|else) (?:please )?(?:wait|stay|hold)\b/g, '')
  if (forbiddenMove.test(text)) return false
  // Ignore a separate question in a mixed call, even if it mentions a turn.
  const instructions = text.split(/[.!?;,]/).map(s => s.trim()).filter(s => !question.test(s) && movementCue.test(s))
  if (instructions.length !== 1) return false
  const command = instructions[0].replace(/^if\b.*?\b(turn|take|go|head|ride|move)\b/, '$1').split(/\b(?:if|unless)\b/)[0]
  const directions = command.match(/\b(?:right|left|straight|back|around|ahead|north|east|south|west)\b/g) ?? []
  if (directions.length > 1) return false
  const turn = directions[0]?.replace('around', 'back').replace('ahead', 'straight')
  if (turn && turn !== relativeTurn(edge, facing) && turn !== compass[heading(edge)]) return false
  const names = landmarkWords(command)
  if (!names.length) {
    const toward = command.match(/\b(?:to|at|towards?|past) (?:the |your )?(\w+)/)?.[1]
    return !!turn && (!toward || toward === directions[0])
  }
  const matches = stop.edges.filter(e => {
    const words = landmarkWords(e.sign)
    return names.every(name => words.includes(name))
  })
  return matches.includes(edge) && (!!turn || matches.length === 1)
}

export const maxAudio = 512 * 1024
export function extension(mime: string) {
  const type = mime.split(';')[0].toLowerCase().trim()
  if (type === 'audio/webm') return 'webm'
  if (type === 'audio/ogg') return 'ogg'
  if (type === 'audio/mp4') return 'mp4'
  return null
}
