import { describe, expect, it } from 'vitest'
import { createEngine } from '../src/engine'
import type { Engine, Mode, Order, Point } from '../src/shared'
import { orders } from '../src/world/orders'

const still = {x:0,y:0}
const modes:Mode[] = ['quick','daily']
const over = (g:Engine) => g.state.phase === 'won' || g.state.phase === 'lost'
const gap = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y)
const cell = (o:Order,p:Point) => o.map.grid[Math.round(p.y)]?.[Math.round(p.x)]
const at = (o:Order,id:string) => o.map.stops.find(s => s.id === id)!

// Holds direction keys along a list of tiles, as a keyboard player would.
function steer(g:Engine,path:Point[],dt = 1/60) {
  for (const to of path) while (!over(g) && gap(g.state.player,to) > 0.1) {
    const dx = to.x-g.state.player.x, dy = to.y-g.state.player.y
    g.tick(dt,{x:Math.abs(dx) > 0.06 ? Math.sign(dx) : 0,y:Math.abs(dy) > 0.06 ? Math.sign(dy) : 0})
  }
  for (let t = 0; t < 0.3 && !over(g); t += dt) g.tick(dt,still)
}
// Taps the furthest tile on the route that the engine accepts, then repeats from there.
function tap(g:Engine,path:Point[]) {
  for (let from = 0; from < path.length-1 && !over(g);) {
    let next = path.length-1
    while (next > from && !g.walkTo(path[next])) next--
    if (next === from) return
    for (let i = 0; i < 3000 && !over(g) && gap(g.state.player,path[next]) > 1e-6; i++) g.tick(1/60,still)
    from = next
  }
  for (let i = 0; i < 20 && !over(g); i++) g.tick(1/60,still)
}
// Some curbs sit in the open beyond the six tiles at which the rider is drawn.
function inOpenView(o:Order,a:Point,b:Point) {
  for (let i = 0; i <= 200; i++) {
    const c = cell(o,{x:a.x+(b.x-a.x)*i/200,y:a.y+(b.y-a.y)*i/200})
    if (c !== '.' && c !== '=') return false
  }
  return true
}
// The walk from this order's spawn to any stop, read through the public engine.
const walkFrom = (o:Order,stop:string) => createEngine({...o,start:stop},'quick').state.shortest

describe.each(orders.map(o => [o.id,o] as const))('%s',(_,order) => {
  it('starts hidden, stopped and with no order running',() => {
    for (const mode of modes) {
      const g = createEngine(order,mode)
      for (let i = 0; i < 120; i++) g.tick(1/60,still)
      expect(g.state).toMatchObject({phase:'ready',visible:false,remaining:mode === 'quick' ? 45 : 40,walked:0})
      const curb = at(order,order.start).at
      if (!inOpenView(order,order.spawn,curb)) expect(g.walkTo(curb)).toBe(false)
    }
  })

  it('is won on foot by keyboard in both modes with ten seconds spare',() => {
    for (const mode of modes) {
      const g = createEngine(order,mode)
      steer(g,g.state.shortest)
      expect(g.state.phase).toBe('won')
      expect(g.state.remaining).toBeGreaterThanOrEqual(10)
      expect(g.state.visible).toBe(true)
    }
  })

  it('is won by tapping only what the player has seen',() => {
    const g = createEngine(order,'daily')
    tap(g,g.state.shortest)
    expect(g.state.phase).toBe('won')
  })

  it('stays winnable after any first turn, in time for the daily clock',() => {
    for (const edge of at(order,order.start).edges) {
      const g = createEngine(order,'daily')
      expect([g.charge(),g.turn(edge.to)]).toEqual([true,true])
      steer(g,walkFrom(order,edge.to))
      while (!over(g) && g.state.target) g.tick(1/60,still)
      for (let i = 0; i < 20 && !over(g); i++) g.tick(1/60,still)
      expect([edge.to,g.state.phase]).toEqual([edge.to,'won'])
    }
  })

  it('never hands off through a wall',() => {
    const g = createEngine(order,'quick')
    const goal = at(order,order.start).at
    const start = g.state.player
    const push = {x:Math.sign(goal.x-start.x),y:Math.sign(goal.y-start.y)}
    for (let i = 0; i < 2800 && !over(g); i++) {
      g.tick(1/60,push)
      expect(['.','=']).toContain(cell(order,g.state.player))
      if (g.state.phase === 'won') expect(g.state.visible).toBe(true)
    }
    expect(over(g)).toBe(true)
  })
})

const maps = [...new Map(orders.map(o => [o.map.id,o])).values()]
describe.each(maps.map(o => [o.map.id,o] as const))('%s roads',(_,order) => {
  it('rides every edge on the road at 4 tiles per second and refuses moves in transit',() => {
    for (const from of order.map.stops) for (const edge of from.edges) {
      const g = createEngine({...order,start:from.id},'quick')
      const length = edge.path.slice(1).reduce((sum,p,i) => sum+gap(edge.path[i],p),0)
      expect(g.turn(edge.to)).toBe(true)
      const {revision} = g.state
      const ticks = Math.round(length/4*60)
      for (let i = 0; i < ticks-1; i++) {
        g.tick(1/60,still)
        expect(cell(order,g.state.rider)).toBe('=')
        expect(g.state.target).toBe(edge.to)
      }
      for (const other of order.map.stops) expect(g.turn(other.id)).toBe(false)
      expect(g.state.revision).toBe(revision)
      g.tick(1/60,still); g.tick(1/60,still)
      expect(g.state).toMatchObject({stop:edge.to,target:null,revision:revision+1,rider:at(order,edge.to).at})
      expect(g.turn(from.id)).toBe(at(order,edge.to).edges.some(e => e.to === from.id))
    }
  })
})

describe('Twin Gates, wrong side',() => {
  const intro = orders.find(o => o.id === 'twin-intro')!
  it('is two tiles away, 30 on foot, and lost by pushing at the wall',() => {
    const g = createEngine(intro,'quick')
    expect(gap(g.state.player,g.state.rider)).toBe(2)
    expect(g.state.shortest.length-1).toBe(30)
    expect(g.honk()).toContain('Very close')
    while (!over(g)) {
      g.tick(1/60,{x:0,y:-1})
      expect(g.state.visible).toBe(false)
    }
    expect(g.state.phase).toBe('lost')
  })
})

describe('clock',() => {
  const order = orders[0]
  it.each([1/144,1/60,1/30,0.1])('expires exactly on time at %f s frames',dt => {
    for (const mode of modes) {
      const g = createEngine(order,mode)
      const total = mode === 'quick' ? 45 : 40, frames = Math.round(total/dt)
      g.tick(dt,{x:-1,y:0})
      for (let i = 1; i < frames-1; i++) g.tick(dt,still)
      expect(g.state.phase).toBe('playing')
      expect(g.state.remaining).toBeCloseTo(dt,6)
      g.tick(dt,still); g.tick(dt,still)
      expect(g.state).toMatchObject({phase:'lost',remaining:0})
    }
  })
  it('gives slow and fast screens the same walk',() => {
    const left = [1/144,1/60,1/30].map(dt => {
      const g = createEngine(order,'quick')
      steer(g,g.state.shortest,dt)
      expect(g.state.phase).toBe('won')
      return g.state.remaining
    })
    expect(Math.max(...left)-Math.min(...left)).toBeLessThan(0.25)
  })
  it('costs two seconds a call and lets the last call lose the order',() => {
    const g = createEngine(order,'quick')
    for (let i = 1; i <= 22; i++) {
      expect(g.charge()).toBe(true)
      expect(g.state).toMatchObject({calls:i,remaining:45-2*i})
    }
    g.charge()
    expect(g.state).toMatchObject({phase:'lost',remaining:0})
    expect(g.charge()).toBe(false)
    expect(g.state.calls).toBe(23)
  })
  it('leaves shared orders untouched after every kind of play',() => {
    const before = JSON.stringify(orders)
    for (const o of orders) {
      const g = createEngine(o,'quick')
      g.honk(); g.inspect(); g.charge(); g.turn(at(o,o.start).edges[0].to)
      steer(g,g.state.shortest)
    }
    expect(JSON.stringify(orders)).toBe(before)
  })
})
