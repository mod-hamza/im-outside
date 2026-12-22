import { expect, test } from 'vitest'
import { createEngine } from '../engine'
import type { Engine, Order, Point } from '../shared'
import { generatedOrders } from './generated'
import { orders } from './orders'

const still = { x: 0, y: 0 }
const over = (g: Engine) => g.state.phase === 'won' || g.state.phase === 'lost'
const route = (o: Order, stop: string) => createEngine({ ...o, start: stop }, 'daily').state.shortest

// Follows a known route with held keys, waits for the rider, and returns the seconds used.
function deliver(g: Engine, path: Point[], run: boolean) {
  for (const to of path) while (!over(g) && Math.hypot(to.x - g.state.player.x, to.y - g.state.player.y) > 0.12) {
    const dx = to.x - g.state.player.x, dy = to.y - g.state.player.y
    g.tick(1 / 60, { x: Math.abs(dx) > 0.07 ? Math.sign(dx) : 0, y: Math.abs(dy) > 0.07 ? Math.sign(dy) : 0 }, run)
  }
  while (!over(g)) g.tick(1 / 60, still)
  expect(g.state.phase).toBe('won')
  return 40 - g.state.remaining
}

// Directing the rider is the point of the game, so a clear call has to be worth its price.
test.each([...orders, ...generatedOrders].map(o => [o.id, o] as const))('%s rewards one good call, walking or running', (id, order) => {
  for (const run of [false, true]) {
    const foot = deliver(createEngine(order, 'daily'), route(order, order.start), run)
    const calls = order.map.stops.find(s => s.id === order.start)!.edges.map(edge => {
      const g = createEngine(order, 'daily')
      expect([g.charge(), g.turn(edge.to)]).toEqual([true, true])
      return deliver(g, route(order, edge.to), run)
    }).sort((a, b) => a - b)
    expect(foot - calls[0]).toBeGreaterThan(0.9)
    // Either turn suits the introduction. Everywhere else the choice matters.
    if (id !== 'twin-intro') expect(calls[1] - calls[0]).toBeGreaterThan(0.5)
  }
})
