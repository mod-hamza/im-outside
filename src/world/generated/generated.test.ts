import { expect, test, vi } from 'vitest'
import { createEngine } from '../../engine'
import { clear, heading, route } from '../../engine/grid'
import { mock } from '../../radio/mock'
import { legal, relativeTurn } from '../../radio/rules'
import type { Edge, Order, Point } from '../../shared'
import { orders } from '../orders'
import { generatedOrders } from './index'

const districts = [...new Set(generatedOrders.map(o => o.map))]
const at = (order: Order) => order.map.stops.find(s => s.id === order.start)!
const key = (p: Point) => p.x + ',' + p.y
const idle = { x: 0, y: 0 }

test('challenge set is deterministic, separate from Daily, with varied walking routes', async () => {
  vi.resetModules()
  const repeated = await import('./index')
  expect(repeated.generatedOrders).toEqual(generatedOrders)
  expect(new Set(generatedOrders.map(o => o.id)).size).toBe(40)
  expect(new Set(districts.map(m => m.id)).size).toBe(10)
  expect(new Set(districts.map(m => m.name)).size).toBe(10)
  expect(new Set(districts.map(m => m.grid.join(''))).size).toBe(10)
  expect(orders.every(o => !o.map.id.startsWith('gen-'))).toBe(true)

  // Compare the directions taken, ignoring the distances of individual legs.
  const shapes = generatedOrders.map(o => {
    const path = createEngine(o, 'quick').state.shortest
    const directions = path.slice(1).map((p, i) => heading(path[i], p))
    return directions.filter((d, i) => directions[i - 1] !== d).join('')
  })
  expect(new Set(shapes).size).toBeGreaterThanOrEqual(30)
})

for (const map of districts) {
  const seeds = generatedOrders.filter(o => o.map === map)
  test(map.name + ' has two equally distant, hidden answers per opening', () => {
    expect(map.grid).toHaveLength(28)
    for (const row of map.grid) expect(row).toMatch(/^[X#.=]{40}$/)
    expect(map.grid[map.pin.y][map.pin.x]).toMatch(/[X#]/)
    expect(new Set(seeds.map(o => key(o.spawn))).size).toBe(2)
    expect(new Set(seeds.map(o => o.start)).size).toBe(4)
    for (const o of seeds) {
      const answers = seeds.filter(other => other.opening === o.opening)
      expect(answers).toHaveLength(2)
      expect(answers[0].spawn).toEqual(answers[1].spawn)
      const [a, b] = answers.map(at)
      expect(a.facts.beside).toBe(b.facts.beside)
      expect(a.facts.above).not.toBe(b.facts.above)
      expect(a.facts.sound).not.toBe(b.facts.sound)
      expect(o.opening).toContain(a.facts.beside)
      expect(clear(map.grid, o.spawn, at(o).at)).toBe(false)
      const walk = route(map.grid, o.spawn, a.pickup)!
      expect(walk.length).toBe(route(map.grid, o.spawn, b.pickup)!.length)
      expect(walk.length - 1).toBeGreaterThanOrEqual(16)
      for (const s of map.stops) {
        const distance = route(map.grid, o.spawn, s.pickup)!.length - 1
        expect(distance).toBeGreaterThanOrEqual(6)
        expect(distance).toBeLessThanOrEqual(60)
      }
    }
  })

  test(map.name + ' connects actual signs by legal roads with unique radio commands', () => {
    const { grid, stops } = map
    const asphalt = new Set<string>()
    for (const stop of stops) {
      const sign = map.signs.find(s => s.icon === stop.id)!
      expect(sign.label).toBe(stop.facts.beside)
      expect(clear(grid, stop.at, sign, true)).toBe(true)
      // Leave a whole facade for the sign, including its icon and label.
      const direction = Math.sign(sign.y - stop.at.y)
      for (let i = 0; i < 4; i++) {
        expect(grid[sign.y + i * direction].slice(sign.x - 2, sign.x + 3)).toBe('XXXXX')
      }
      expect(stop.edges.length).toBeGreaterThanOrEqual(2)
      for (const edge of stop.edges) {
        const end = stops.find(s => s.id === edge.to)!
        expect(edge.path[0]).toEqual(stop.at)
        expect(edge.path.at(-1)).toEqual(end.at)
        expect(end.edges.find(e => e.to === stop.id)?.path).toEqual([...edge.path].reverse())
        for (const command of ['go to ' + edge.sign, relativeTurn(edge, stop.facing)]) {
          const decision = mock(command, stop)
          expect(decision).toEqual({ action: 'call', to: edge.to })
          expect(legal(decision, stop, stop.facing, command)).toBe(true)
        }
        edge.path.slice(1).forEach((to, i) => {
          const from = edge.path[i], dx = to.x - from.x, dy = to.y - from.y
          expect(dx === 0).not.toBe(dy === 0)
          for (let k = 0; k <= Math.abs(dx + dy); k++) {
            const x = from.x + k * Math.sign(dx), y = from.y + k * Math.sign(dy)
            expect(grid[y][x]).toBe('=')
            asphalt.add(key({ x, y }))
          }
        })
      }
    }
    expect(asphalt.size).toBe(grid.join('').split('=').length - 1)
  })
}

// Use the public movement and radio actions on the shorter Daily clock.
// Follow four-neighbour walks one tile at a time so all taps are in view.
function finish(order: Order, tap: boolean, edge?: Edge) {
  const game = createEngine(order, 'daily')
  expect(game.state.visible).toBe(false)
  const goal = edge?.path.at(-1) ?? at(order).pickup
  const path = route(order.map.grid, order.spawn, goal)!
  if (edge) {
    expect(game.charge() && game.turn(edge.to)).toBe(true)
    expect(game.charge()).toBe(false)
    expect(game.state.target).toBe(edge.to)
  }
  for (let i = 1; i < path.length && game.state.phase !== 'won'; i++) {
    const from = path[i - 1], to = path[i]
    if (tap) expect(game.walkTo(to)).toBe(true)
    game.tick(1 / 3, tap ? idle : { x: to.x - from.x, y: to.y - from.y })
  }
  game.tick(40, idle)
  expect(game.state.phase).toBe('won')
  expect(game.state.remaining).toBeGreaterThan(10)
  if (edge) {
    expect(game.state.stop).toBe(edge.to)
    expect(game.state.revision).toBe(2)
    expect(game.state.calls).toBe(1)
  }
  return 40 - game.state.remaining
}

for (const order of generatedOrders) {
  test(order.id + ' rewards the right turn and stays winnable after either turn', () => {
    const options = at(order).edges
    expect(options).toHaveLength(2)
    for (const tap of [true, false]) {
      const walk = finish(order, tap)
      const [quick, slow] = options.map(edge => finish(order, tap, edge)).sort((a, b) => a - b)
      expect(quick).toBeLessThan(order.map.par)
      expect(walk - quick).toBeGreaterThan(1)
      expect(slow - quick).toBeGreaterThan(2)
    }
  })
}
