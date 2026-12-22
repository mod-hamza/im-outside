import { expect, test } from 'vitest'
import type { Stop } from '../shared.js'
import { mock, relativeTurn } from './index.js'
import { legal } from './rules.js'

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
