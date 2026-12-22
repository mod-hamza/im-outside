import { describe, expect, it } from 'vitest'
import { createEngine } from '../src/engine'
import { iconNames } from '../src/art/landmarks'
import { mock } from '../src/radio/mock'
import { relativeTurn } from '../src/radio/rules'
import type { Engine, Order, Point } from '../src/shared'
import { endlessOrder, odds } from '../src/world/endless'

const still = {x:0,y:0}
const seeds = Array.from({length:120},(_,i) => i+1).concat(20261222,2**31-1)
const gap = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y)
const over = (g:Engine) => g.state.phase === 'won' || g.state.phase === 'lost'
const at = (o:Order,id:string) => o.map.stops.find(s => s.id === id)!
const walkFrom = (o:Order,stop:string) => createEngine({...o,start:stop},'quick').state.shortest

// Holds direction keys along the route, then waits for the rider.
function play(g:Engine,path:Point[]) {
  for (const to of path) while (!over(g) && gap(g.state.player,to) > 0.1) {
    const dx = to.x-g.state.player.x, dy = to.y-g.state.player.y
    g.tick(1/60,{x:Math.abs(dx) > 0.06 ? Math.sign(dx) : 0,y:Math.abs(dy) > 0.06 ? Math.sign(dy) : 0})
  }
  for (let i = 0; i < 2400 && !over(g); i++) g.tick(1/60,still)
  return g.state
}

describe('endless streets',() => {
  const orders = seeds.map(endlessOrder)

  it('builds the same street from the same seed, and a different one from each other seed',() => {
    expect(orders.map(o => JSON.stringify(o))).toEqual(seeds.map(s => JSON.stringify(endlessOrder(s))))
    expect(new Set(orders.map(o => JSON.stringify([o.map.grid,o.spawn,o.map.stops.map(s => [s.at,s.facts])]))).size).toBe(seeds.length)
    for (const bad of [0,-1,1.5,NaN,2**31]) expect(() => endlessOrder(bad)).toThrow()
  })

  it('can be won on foot alone on the daily clock, with ten seconds left',() => {
    for (const o of orders) {
      const g = createEngine(o,'daily')
      expect(g.state.visible).toBe(false)
      const end = play(g,g.state.shortest)
      expect([o.id,end.phase]).toEqual([o.id,'won'])
      expect(end.remaining).toBeGreaterThan(10)
    }
  })

  it('is faster with one clear call, and slower with the wrong turn',() => {
    for (const o of orders) {
      const foot = createEngine(o,'daily')
      const walked = play(foot,foot.state.shortest).remaining
      const called = at(o,o.start).edges.map(e => {
        const g = createEngine(o,'daily')
        expect([g.charge(),g.turn(e.to)]).toEqual([true,true])
        const end = play(g,walkFrom(o,e.to))
        expect([o.id,e.to,end.phase]).toEqual([o.id,e.to,'won'])
        return end.remaining
      })
      expect(Math.max(...called)-walked).toBeGreaterThan(1.5)
      expect(Math.max(...called)-Math.min(...called)).toBeGreaterThan(1.5)
      expect(odds(o).good).toBeLessThan(odds(o).foot)
    }
  })

  it('opens with a line that fits two curbs, and gives each its own answer',() => {
    for (const o of orders) {
      const rider = at(o,o.start)
      const same = o.map.stops.filter(s => s.facts.beside === rider.facts.beside)
      expect(same).toHaveLength(2)
      expect(new Set(o.map.stops.map(s => s.facts.above)).size).toBe(o.map.stops.length)
      expect(new Set(o.map.signs.map(s => s.icon)).size).toBe(o.map.signs.length)
      for (const s of o.map.signs) expect(iconNames).toContain(s.icon)
    }
  })

  it('has six signed curbs on a road loop, and the offline radio understands every sign and turn',() => {
    for (const o of orders) {
      expect(o.map.grid).toHaveLength(28)
      for (const row of o.map.grid) expect(row).toMatch(/^[X#.=]{40}$/)
      expect(o.map.stops).toHaveLength(6)
      for (const s of o.map.stops) {
        expect(s.edges).toHaveLength(2)
        for (const e of s.edges) {
          expect(mock('Head towards the '+e.sign,s)).toEqual({action:'call',to:e.to})
          expect(mock(relativeTurn(e,s.facing),s)).toEqual({action:'call',to:e.to})
          e.path.slice(1).forEach((b,i) => {
            const a = e.path[i], steps = gap(a,b)
            for (let j = 0; j <= steps; j++)
              expect(o.map.grid[a.y+(b.y-a.y)*j/steps][a.x+(b.x-a.x)*j/steps]).toBe('=')
          })
        }
      }
    }
  })
})
