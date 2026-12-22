import { expect, test } from 'vitest'
import type { Edge, Facing, RadioRequest } from '../../shared.js'
import { orders } from '../../world/orders.js'
import { legal, scene } from '../rules.js'
import { radioIntent } from './intent.js'

const order = orders[0]
const { map } = order
const tea = map.stops.find(stop => stop.id === order.start)!
const headings: Facing[] = ['N', 'E', 'S', 'W']
const forward = { N: [0,-1], E: [1,0], S: [0,1], W: [-1,0] }

// Independent of the heading arithmetic in rules.ts. Measure the first
// road segment along the rider's forward and right axes.
function commands(edge: Edge, facing: Facing) {
  const [a, b] = edge.path
  const dx = b.x - a.x, dy = b.y - a.y
  const [fx, fy] = forward[facing]
  const along = fx * dx + fy * dy
  const right = fx * dy - fy * dx
  const turn = along ? (along > 0 ? 'straight' : 'back') : (right > 0 ? 'right' : 'left')
  const compass = dx ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north')
  return ['Go ' + turn, 'Head ' + compass, 'Go to the ' + edge.sign]
}

function proposal(exit: number, extra: Record<string, string> = {}) {
  const content = JSON.stringify({
    intent: 'GUIDE', fact: 'NONE', test: 'ALWAYS', landmark: 'NONE',
    ifTrue: 'E' + exit, ifFalse: 'HOLD', reason: 'CLEAR', ...extra,
  })
  return { choices: [{ finish_reason: 'stop', message: { content } }] }
}

test('every turn in every district accepts only the matching exit, even with a wrong model proposal', () => {
  for (const district of new Set(orders.map(o => o.map))) {
    for (const stop of district.stops) for (const facing of headings) {
      for (const allowed of stop.edges) {
        for (const line of commands(allowed, facing)) {
          const { decode } = radioIntent(district, stop, facing, line)
          stop.edges.forEach((candidate, i) => {
            const shouldMove = candidate === allowed
            const description = [district.id, stop.id, facing, line, candidate.sign].join(' / ')
            expect(legal({ action: 'call', to: candidate.to }, stop, facing, line), description).toBe(shouldMove)
            expect(decode(proposal(i))?.to, description).toBe(shouldMove ? candidate.to : undefined)
          })
        }
      }
    }
  }
})

test.each([
  "What's above your head?", 'Where do I go to find you?', 'Is the turn toward the bakery?',
  'Go right or left', 'Go to the clinic or the bakery', 'Turn around', 'Head north',
  'Stay there. Go right.', 'No right turn', "You shouldn't go right",
  'Turn right then left', 'Turn right and go ahead', 'Take two rights', 'Go to the lighthouse',
  'Go right toward the lighthouse', 'Turn left at the lighthouse',
])('no legal exit may be used for “%s”', message => {
  const { decode } = radioIntent(map, tea, 'S', message)
  tea.edges.forEach((edge, i) => {
    expect(decode(proposal(i))?.to).toBeUndefined()
    expect(legal({ action: 'call', to: edge.to }, tea, 'S', message)).toBe(false)
  })
})

test('a mistaken landmark, test or branch cannot turn a false condition into a move', () => {
  const intent = (message: string) => radioIntent(map, tea, 'S', message)
  const tank = { test: 'VISIBLE', landmark: tea.facts.above }
  for (const message of [
    'If there is a fish above, go to the bakery.',
    'If there is a lighthouse, go to the bakery.',
    'Go to the bakery.',
  ]) expect(intent(message).decode(proposal(0, tank))?.to).toBeUndefined()
  const line = 'If there is a tank above, go to the bakery. Otherwise wait.'
  expect(intent(line).decode(proposal(0, { ...tank, test: 'NOT_VISIBLE', ifFalse: 'E0' }))?.to).toBeUndefined()
  expect(intent(line).decode(proposal(0, tank))?.to).toBe('bread')
})

test.each([
  "If you're at the one with the big yellow drum on top, take your right past the bread place. Otherwise stay there.",
  "If there's a yellow barrel upstairs, take your right to the bread shop. Otherwise wait.",
  'If there is a tank over your head, go right.',
  'Head towards the bakery if you see the yellow tank.',
])('a validated conditional changes the outcome across the two real tea stalls for “%s”', line => {
  const declared = proposal(0, { test: 'VISIBLE', landmark: tea.facts.above })
  const fish = map.stops.find(s => s.id === 'fish')!
  expect(radioIntent(map, tea, tea.facing, line).decode(declared)).toEqual({ action: 'call', to: 'bread' })
  expect(radioIntent(map, fish, fish.facing, line).decode(declared)).toEqual({ action: 'hold' })
})

test('parked states must be reachable from the named order in exactly the claimed turns', () => {
  const parked: RadioRequest = { orderId: order.id, version: map.version, stop: 'bread', facing: 'W',
    revision: 2, turnId: 'arrival', message: 'Above you?' }
  expect(scene(parked)?.stop.id).toBe('bread')
  for (const revision of [1, 3, 4, 1_000_000]) expect(scene({ ...parked, revision })).toBeNull()
  expect(scene({ ...parked, revision: 4, stop: 'tea', facing: 'E' })?.stop.id).toBe('tea')
})
