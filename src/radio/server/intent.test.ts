import { expect, test } from 'vitest'
import { orders } from '../../world/orders.js'
import { radioIntent } from './intent.js'

const { map, start } = orders[0]
const tea = map.stops.find(s => s.id === start)!
const bakery = tea.edges.findIndex(e => e.sign.toLowerCase().includes('bakery'))
const base = { intent: 'GUIDE', fact: 'NONE', test: 'ALWAYS', landmark: 'NONE', ifTrue: 'E' + bakery, ifFalse: 'HOLD', reason: 'CLEAR' }
const envelope = (data: unknown) => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(data) } }] })

test('the model selects a grounded condition, the server decides whether it is satisfied', () => {
  const message = "If there’s a yellow drum overhead, take your right to the bakery. Otherwise wait."
  const proposal = { ...base, test: 'VISIBLE', landmark: tea.facts.above }
  const intent = radioIntent(map, tea, 'S', message)
  expect(intent.decode(envelope(proposal))).toEqual({ action: 'call', to: tea.edges[bakery].to })
  const fish = { ...tea, facts: { ...tea.facts, above: 'Fish shutter' } }
  const other = radioIntent(map, fish, 'S', message)
  expect(other.decode(envelope(proposal))).toEqual({ action: 'hold' })
  expect(other.decode(envelope({ ...proposal, test: 'NOT_VISIBLE' }))).toEqual({ action: 'hold' })
  expect(intent.decode(envelope(base))).toBeNull() // model missed the condition
})

test('unknown fields, made-up exits, unsupported facts and invalid structures cannot move', () => {
  const { decode } = radioIntent(map, tea, 'S', 'Take your right')
  for (const bad of [{ x: 20 }, { ifTrue: 'E900' }, { intent: 'ASK' }, { test: 'VISIBLE' },
    { fact: 'coords' }, { ifFalse: 'E0' }, { test: 'VISIBLE', landmark: 'Purple lighthouse' }]) {
    expect(decode(envelope({ ...base, ...bad }))).toBeNull()
  }
  expect(decode(envelope({ ...base, reason: 'MULTIPLE_TURNS' }))).toEqual({ action: 'clarify' })
  expect(decode({ choices: [{ finish_reason: 'length' }] })).toBeNull()
  expect(decode({ choices: [{ finish_reason: 'stop', message: { content: '{' } }] })).toBeNull()
  expect(decode(undefined)).toBeNull()
})

test('mixed questions and directions produce only one decision', () => {
  const { decode } = radioIntent(map, tea, 'S', "What's above you? Take your right.")
  expect(decode(envelope({ ...base, intent: 'ASK_AND_GUIDE', fact: 'above' })))
    .toEqual({ action: 'call', ask: 'above', to: tea.edges[bakery].to })
})
