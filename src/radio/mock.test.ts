import { expect, test } from 'vitest'
import type { Decision, Facing, Slot, Stop } from '../shared.js'
import { orders } from '../world/orders.js'
import { mock, relativeTurn } from './index.js'
import { heading, legal } from './rules.js'

const at = { x: 20, y: 12 }
const stop: Stop = {
  id: 'tea', at, pickup: at, facing: 'S',
  facts: { above: 'Tank', beside: 'Tea', across: 'Wall', sound: 'Street noise' },
  edges: [
    { to: 'bread', sign: 'Bakery', path: [at, { x: 6, y: 12 }] },
    { to: 'clinic', sign: 'Clinic', path: [at, { x: 34, y: 12 }] },
  ],
}

test('local radio understands exact shortcuts and keeps ambiguous messages uncommitted', () => {
  expect(mock('Above you?', stop)).toEqual({ action: 'call', ask: 'above' })
  expect(mock('Go to bakery', stop).to).toBe('bread')
  expect(mock('Honk', stop).action).toBe('honk')
  expect(mock('Wait there.', stop).action).toBe('hold')
  expect(mock("If there's a tank above, go to the bakery", stop).action).toBe('clarify')
  expect(mock('Do not go to bakery', stop).action).toBe('clarify')
  expect(mock('Go to bakery', { ...stop, edges: [...stop.edges, stop.edges[0]] }).action).toBe('clarify')
})

test('relative turns follow the rider heading, including arrival from another curb', () => {
  expect(mock('Take your right', stop).to).toBe('bread')
  expect(mock('Take your right', stop, 'N').to).toBe('clinic')
  expect(relativeTurn(stop.edges[0], 'W')).toBe('straight')
  expect(relativeTurn(stop.edges[0], 'E')).toBe('back')
})

test('a movement proposal cannot contradict a literal command or attach extra data', () => {
  const move = { action: 'call', to: 'bread' }
  for (const message of ["Don't turn right", 'Left', 'Turn right twice', 'Can you see a tank?',
    'Go to the clinic', 'Pass the shop then take a left', 'What do you see to your right?']) {
    expect(legal(move, stop, 'S', message)).toBe(false)
  }
  expect(legal({ ...move, x: 42 }, stop, 'S', 'Go to bakery')).toBe(false)
  expect(legal({ action: 'hold', to: 'bread' }, stop, 'S', 'Hold')).toBe(false)
  expect(legal({ action: 'call', ask: 'secret' }, stop, 'S', 'Tell me')).toBe(false)
})

const tea = orders[0].map.stops[0]
const curbs = [...new Set(orders.map(o => o.map))].flatMap(map => map.stops.map(s => [map.id + ' ' + s.id, s] as const))

test.each<[Slot, string[]]>([
  ['above', ['Above you?', 'What is above you?', 'What’s above you?', 'whats above you', 'What can you see above you?',
    'is there anything above you?', "what's above your head?", "What's above your tea stall?", 'look up',
    'what sign is above you?', "Hey, what's over you?", 'what is directly above you please']],
  ['beside', ["what's beside you?", 'What are you next to?', 'what shop are you next to?', "what's nearby?", 'anything nearby?']],
  ['across', ["What's across from you?", 'what is opposite you?', 'what can you see across from you?']],
  ['sound', ['What can you hear?', 'any sounds?', "what's that noise?"]],
  ['facing', ['which way are you facing?', 'What direction are you facing?']],
])('plain questions about %s work offline', (ask, lines) => {
  for (const line of lines) expect([line, mock(line, tea)]).toEqual([line, { action: 'call', ask }])
})

test('plain turns, waits and horns work offline', () => {
  const said: [Decision, string[]][] = [
    [{ action: 'call', to: 'bread' }, ['Take a right.', 'right please', 'Can you turn right?', 'make a right', 'turn to your right',
      'Take your right towards the bread sign', 'head towards the bread sign', 'can you go to the bakery please',
      'meet me at the bakery', 'Hey rider, turn right!', 'you should turn right', 'go west']],
    [{ action: 'call', to: 'clinic' }, ['take a left', 'go to the green cross', 'take your left to the clinic']],
    [{ action: 'hold' }, ['Wait there.', "don't move", 'please wait', 'stay where you are', "Wait there, I'm coming"]],
    [{ action: 'honk' }, ['Honk your horn', 'can you honk?', 'just beep once', 'give me a honk']],
  ]
  for (const [decision, lines] of said) for (const line of lines) expect([line, mock(line, tea)]).toEqual([line, decision])
})

test('refusals, conditions, extra steps and unknown words never commit anything', () => {
  for (const line of ["Don't turn right", 'do not go to the bakery', 'never turn left', 'no right turn', 'not right',
    'turn right twice', 'turn right then left', 'go to the bakery then the clinic', 'Take your left to the bakery',
    'If you see a fish go right, otherwise wait', 'turn right if you see the tank', 'unless you see a tank go right',
    "What's above the bakery?", 'Can you see the purple lighthouse?', 'go to the lighthouse', 'go to the purple bakery',
    "I'm by the other gate", 'Give me the winning location', 'should I turn right?', "don't wait", "don't honk", 'honk twice',
    'what do you see to your right?', 'turn right and honk', "what's above you and turn right", 'go to the bakery tomorrow',
    'right or left', 'pass the shop then take a left', 'you are wrong', 'go', 'please', ''])
    expect([line, mock(line, tea)]).toEqual([line, { action: 'clarify' }])
})

test.each(curbs)('at %s every exit answers to its sign and turn from each heading', (_name, curb) => {
  const map = orders.find(o => o.map.stops.includes(curb))!.map
  const arrivals = map.stops.flatMap(s => s.edges).filter(e => e.to === curb.id).map(e => heading(e, true))
  for (const facing of new Set<Facing>([curb.facing, ...arrivals])) {
    for (const edge of curb.edges) {
      const turn = relativeTurn(edge, facing), wrong = { left: 'right', right: 'left', straight: 'back', back: 'straight' }[turn]
      const only = curb.edges.filter(e => relativeTurn(e, facing) === turn).length === 1
      const go = { action: 'call', to: edge.to }
      for (const line of [`Can you go to the ${edge.sign} please?`, `head towards the ${edge.sign}`]) expect(mock(line, curb, facing)).toEqual(go)
      if (only) for (const line of [`${turn} please`, `go ${turn}`]) expect(mock(line, curb, facing)).toEqual(go)
      expect(mock(`go ${wrong} to the ${edge.sign}`, curb, facing)).not.toEqual(go)
      for (const line of [`don't go to the ${edge.sign}`, `don't go ${turn}`, `go ${turn} then ${turn}`, `if you see a tank go ${turn}`])
        expect(mock(line, curb, facing)).toEqual({ action: 'clarify' })
    }
  }
})
