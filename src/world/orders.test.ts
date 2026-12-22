import { expect, test } from 'vitest'
import type { District, Order, Point } from '../shared'
import { orders } from './orders'
import { p } from './layout'

const districts = [...new Set(orders.map(o => o.map))]
const rider = (o: Order) => o.map.stops.find(s => s.id === o.start)!
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Shortest walk over tile centres, independent of the engine's collision tolerance.
function distance(map: District, from: Point, to: Point, allowed = '.=') {
  const queue = [{ ...from, steps: 0 }]
  const seen = new Set<string>()
  for (const { x, y, steps } of queue) {
    const key = x + ',' + y
    if (seen.has(key) || !allowed.includes(map.grid[y]?.[x])) continue
    if (x === to.x && y === to.y) return steps
    seen.add(key)
    for (const next of [p(x - 1, y), p(x + 1, y), p(x, y - 1), p(x, y + 1)]) {
      queue.push({ ...next, steps: steps + 1 })
    }
  }
  return Infinity
}

// Samples the straight line between two tile centres, independent of the engine's sight check.
function openView({ grid }: District, a: Point, b: Point) {
  const steps = Math.ceil(gap(a, b) * 50)
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(a.x + (b.x - a.x) * i / steps), y = Math.round(a.y + (b.y - a.y) * i / steps)
    if (!'.='.includes(grid[y][x])) return false
  }
  return true
}

test('unique scenario and district IDs', () => {
  expect(new Set(orders.map(o => o.id)).size).toBe(orders.length)
  expect(new Set(districts.map(m => m.id)).size).toBe(districts.length)
  expect(districts.map(m => m.id)).toEqual(['twin', 'bazaar', 'platform'])
})

for (const map of districts) {
  const seeds = orders.filter(o => o.map === map)
  test(map.name + ' has distinct starts with paired, distinguishable clues', () => {
    expect(new Set(seeds.map(o => o.start)).size).toBeGreaterThanOrEqual(4)
    expect(new Set(seeds.map(o => o.spawn.x + ',' + o.spawn.y)).size).toBeGreaterThanOrEqual(2)
    expect(new Set(seeds.map(o => o.opening)).size).toBeGreaterThanOrEqual(2)
    for (const o of seeds) {
      const pair = seeds.filter(other => other.opening === o.opening).map(rider)
      expect(pair).toHaveLength(2)
      expect(pair[0].facts.beside).toBe(pair[1].facts.beside)
      expect(pair[0].facts.above).not.toBe(pair[1].facts.above)
    }
    expect(map.grid).toHaveLength(28)
    for (const row of map.grid) expect(row).toMatch(/^[X#.=]{40}$/)
    for (const sign of map.signs) {
      expect(map.grid[sign.y]?.[sign.x]).toBeDefined()
      expect(sign.label.trim()).toBeTruthy()
    }
  })

  test(map.name + ' only offers signed, reversible drives on the road', () => {
    expect(new Set(map.stops.map(s => s.id)).size).toBe(map.stops.length)
    for (const stop of map.stops) {
      expect(stop.pickup).toEqual(stop.at)
      expect(stop.edges.length).toBeGreaterThanOrEqual(2)
      expect(new Set(stop.edges.map(e => e.to)).size).toBe(stop.edges.length)
      const exits = new Set<string>()
      for (const { path, to, sign } of stop.edges) {
        const end = map.stops.find(s => s.id === to)!
        expect(sign.trim()).toBeTruthy()
        expect(path[0]).toEqual(stop.at)
        expect(path.at(-1)).toEqual(end.at)
        expect(end.edges.find(e => e.to === stop.id)?.path).toEqual([...path].reverse())
        exits.add([Math.sign(path[1].x - stop.at.x), Math.sign(path[1].y - stop.at.y)].join(','))
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1], b = path[i]
          expect(a.x === b.x).not.toBe(a.y === b.y)
          const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y)
          for (let j = 0; j <= gap(a, b); j++) {
            expect(map.grid[a.y + j * dy]?.[a.x + j * dx]).toBe('=')
          }
        }
      }
      expect(exits.size).toBe(stop.edges.length)
    }
  })

  for (const o of seeds) {
    test(o.id + ' starts hidden and every possible handoff fits the daily budget', () => {
      const { at } = rider(o)
      expect(openView(map, o.spawn, at)).toBe(false)
      expect(distance(map, o.spawn, at)).toBeGreaterThanOrEqual(12)
      if (gap(o.spawn, at) <= 6) {
        // Both close starts straddle a solid wall.
        expect(at.x).toBe(o.spawn.x)
        expect(map.grid[(at.y + o.spawn.y) / 2][at.x]).toBe('#')
      }
      for (const { pickup } of map.stops) {
        expect(gap(o.spawn, pickup)).toBeGreaterThan(1.25)
        const seconds = distance(map, o.spawn, pickup) / 3 + 2 + 0.25
        expect(seconds).toBeLessThanOrEqual(40 - 10)
      }
    })
  }
}

test('Platform Zero spawns do not favour either answer', () => {
  for (const [first, second, walk] of [['bell', 'fan', 15], ['one', 'two', 19]] as const) {
    const [a, b] = [first, second].map(id => orders.find(o => o.id === 'platform-' + id)!)
    expect(a.spawn).toEqual(b.spawn)
    for (const o of [a, b]) {
      expect(distance(o.map, o.spawn, rider(o).at)).toBe(walk)
      expect(openView(o.map, a.spawn, rider(o).at)).toBe(false)
    }
  }
})

test('two tiles apart, 30 to walk, 16 after the rider turns right', () => {
  const intro = orders[0]
  expect(intro.id).toBe('twin-intro')
  expect(intro.spawn).toEqual(p(20, 14))
  const tea = rider(intro)
  expect(tea.at).toEqual(p(20, 12))
  expect(tea.facing).toBe('S')
  expect(distance(intro.map, intro.spawn, tea.pickup)).toBe(30)
  const leg = tea.edges.find(e => e.to === 'bread')!
  expect(leg.path).toEqual([tea.at, p(6, 12)])
  expect(gap(leg.path[0], leg.path[1]) / 4).toBe(3.5)
  expect(distance(intro.map, intro.spawn, leg.path[1])).toBe(16)
  expect(rider(orders[1]).facts.above).toContain('fish')
  expect(rider(orders[1]).facing).toBe('N')
})

test('the wall gaps, market aisle and footbridge each beat the road', () => {
  for (const [id, a, b] of [
    ['twin', p(6, 12), p(6, 14)],
    ['bazaar', p(6, 14), p(34, 14)],
    ['platform', p(24, 8), p(24, 20)],
  ] as const) {
    const map = districts.find(m => m.id === id)!
    const drive = distance(map, a, b, '=')
    expect(Number.isFinite(drive)).toBe(true)
    expect(distance(map, a, b)).toBeLessThan(drive)
  }
})
