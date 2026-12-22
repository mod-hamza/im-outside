import { describe, expect, it } from 'vitest'
import { createEngine } from '../src/engine'
import type { Engine, Point } from '../src/shared'
import { orders } from '../src/world/orders'

const still = {x:0,y:0}
const p = (x:number,y:number):Point => ({x,y})
const gap = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y)
const intro = orders.find(o => o.id === 'twin-intro')!
const over = (g:Engine) => g.state.phase === 'won' || g.state.phase === 'lost'
const rates = [1/144,1/120,1/75,1/60,1/50,1/30,0.1]
const uneven = [0.011,0.017,0.009,0.034,0.016,0.052,0.0083]

// The rider needs 3.5 s to reach the bakery, where the player is already waiting.
const waiting = () => createEngine({...intro,spawn:p(6,13)},'quick')
// Runs until the order ends and returns the active time used.
function finish(g:Engine,frame:(i:number) => number) {
  for (let i = 0; i < 20000 && !over(g); i++) g.tick(frame(i),still)
  return 45-g.state.remaining-2*g.state.calls
}

describe('handoff hold',() => {
  it.each(rates)('lasts a full quarter second after the rider parks, at %f s frames',dt => {
    const g = waiting()
    g.turn('bread')
    const used = finish(g,() => dt)
    expect(g.state.phase).toBe('won')
    expect(used).toBeGreaterThanOrEqual(3.75-1e-6)
    expect(used).toBeLessThanOrEqual(3.75+1/60+1e-6)
  })
  it('lasts as long with uneven frames',() => {
    const g = waiting()
    g.turn('bread')
    const used = finish(g,i => uneven[i%uneven.length])
    expect(g.state.phase).toBe('won')
    expect(used).toBeGreaterThanOrEqual(3.75-1e-6)
    expect(used).toBeLessThanOrEqual(3.75+1/60+1e-6)
  })
  it('counts only time inside the pickup circle when the player walks in',() => {
    for (const dt of rates) {
      const g = createEngine({...intro,start:'bread',spawn:p(9,12)},'quick')
      let inside = -1, time = 0
      for (let i = 0; i < 2000 && !over(g); i++) {
        g.tick(dt,{x:-1,y:0})
        time += dt
        if (inside < 0 && gap(g.state.player,p(6,12)) <= 1.25) inside = time
      }
      expect(g.state.phase).toBe('won')
      // The circle is entered during the frame before it is first observed.
      expect(45-g.state.remaining).toBeGreaterThanOrEqual((3-1.25)/3+0.25-1e-6)
      expect(45-g.state.remaining).toBeLessThanOrEqual((3-1.25)/3+0.25+2/60+1e-6)
      expect(inside).toBeGreaterThan(0)
    }
  })
  it('starts again after the player steps out',() => {
    const g = createEngine({...intro,start:'bread',spawn:p(9,12)},'quick')
    while (gap(g.state.player,p(6,12)) > 1.2) g.tick(1/60,{x:-1,y:0})
    for (let i = 0; i < 8; i++) g.tick(1/60,still)
    for (let i = 0; i < 6; i++) g.tick(1/60,{x:1,y:0})
    expect(gap(g.state.player,p(6,12))).toBeGreaterThan(1.25)
    while (gap(g.state.player,p(6,12)) > 1.2) g.tick(1/60,{x:-1,y:0})
    for (let i = 0; i < 12; i++) g.tick(1/60,still)
    expect(g.state.phase).toBe('playing')
    for (let i = 0; i < 4; i++) g.tick(1/60,still)
    expect(g.state.phase).toBe('won')
  })
  it('is cancelled when the rider is sent away, and never completes in transit',() => {
    const g = createEngine({...intro,start:'bread',spawn:p(9,12)},'quick')
    while (gap(g.state.player,p(6,12)) > 1.2) g.tick(1/60,{x:-1,y:0})
    for (let i = 0; i < 8; i++) g.tick(1/60,still)
    expect(g.turn('tea')).toBe(true)
    for (let i = 0; i < 60; i++) g.tick(1/60,still)
    expect(g.state).toMatchObject({phase:'playing',target:'tea'})
  })
})

describe('handoff and expiry together',() => {
  // Leaves exactly `left` seconds on the clock when the rider sets off.
  function race(left:number,dt:number) {
    const g = waiting()
    while (g.state.remaining-2 >= left) g.charge()
    for (let i = 0; g.state.remaining-left > 1e-9 && i < 2000; i++) g.tick(Math.min(1/60,g.state.remaining-left),still)
    expect(g.state.remaining).toBeCloseTo(left,8)
    g.turn('bread')
    finish(g,() => dt)
    return g.state
  }
  it.each(rates)('wins when the hold completes exactly at zero, at %f s frames',dt => {
    expect(race(3.75,dt)).toMatchObject({phase:'won'})
  })
  it.each(rates)('loses when time runs out a hundredth earlier, at %f s frames',dt => {
    expect(race(3.74,dt)).toMatchObject({phase:'lost',remaining:0})
  })
  it('loses exactly at zero while the rider is still on the way',() => {
    for (const dt of rates) {
      const run = race(3.4,dt)
      expect(run).toMatchObject({phase:'lost',remaining:0,target:'bread'})
      expect(run.rider.x).toBeCloseTo(20-3.4*4,5)
    }
  })
  it('freezes everything once the order has ended',() => {
    const g = waiting()
    g.turn('bread')
    finish(g,() => 1/60)
    const before = JSON.stringify(g.state)
    g.tick(1,p(1,0)); g.walkTo(p(6,14)); g.turn('tea'); g.charge(); g.honk(); g.inspect()
    expect(JSON.stringify(g.state)).toBe(before)
  })
})

describe('a call on the last tick',() => {
  it('reaches every whole second without rounding up the displayed clock',() => {
    for (const fps of [10,30,60,75,120,144]) {
      const g = createEngine(intro,'quick')
      g.honk()
      for (let second=1; second<=45; second++) {
        for (let i=0; i<fps; i++) g.tick(1/fps,p(0,-1))
        expect(g.state.remaining).toBe(45-second)
        expect(g.state.cooldown).toBe(Math.max(0,5-second))
      }
    }
  })
  // Many small frames leave a rounding residue, which must never survive as time on the clock.
  it('ends the order when it uses exactly the time that is left, at any frame rate',() => {
    for (const mode of ['quick','daily'] as const) for (const fps of [144,120,75,60,50,30,10]) for (const left of [2,1]) {
      const g = createEngine(intro,mode)
      g.tick(1/fps,p(1,0))
      const frames = Math.round((g.state.remaining-left)*fps)
      for (let i = 0; i < frames; i++) g.tick(1/fps,still)
      expect(g.state.remaining).toBeCloseTo(left,6)
      expect(g.charge()).toBe(true)
      expect([mode,fps,left,g.state.phase,g.state.remaining]).toEqual([mode,fps,left,'lost',0])
      expect([g.turn('bread'),g.charge()]).toEqual([false,false])
    }
  })
  it('keeps the order alive when a hundredth of a second would remain',() => {
    const g = createEngine(intro,'quick')
    g.tick(1/60,p(1,0))
    while (g.state.remaining > 3) g.tick(1/60,still)
    g.tick(g.state.remaining-2.01,still)
    expect(g.charge()).toBe(true)
    expect(g.state.phase).toBe('playing')
    expect(g.state.remaining).toBeCloseTo(0.01,6)
  })
})

describe('changing direction',() => {
  it('keeps the scooter at 4 tiles per second through bends at any frame rate',() => {
    for (const order of orders) for (const from of order.map.stops) for (const edge of from.edges) {
      if (edge.path.length < 3) continue
      const length = edge.path.slice(1).reduce((n,at,i) => n+gap(edge.path[i],at),0)
      for (const dt of rates) {
        const g = createEngine({...order,start:from.id},'quick')
        g.turn(edge.to)
        while (g.state.target && !over(g)) g.tick(dt,still)
        const used = 45-g.state.remaining
        expect(used).toBeGreaterThanOrEqual(length/4-1e-6)
        expect(used).toBeLessThanOrEqual(length/4+dt+1e-6)
        expect(g.state.scooterTrail).toEqual(edge.path)
      }
    }
  })
  it('keeps a tapped walk at 3 tiles per second around a corner',() => {
    for (const dt of rates) {
      const g = createEngine({...intro,spawn:p(4,14)},'quick')
      expect(g.walkTo(p(9,12))).toBe(true)
      while (gap(g.state.player,p(9,12)) > 1e-6 && !over(g)) g.tick(dt,still)
      expect(45-g.state.remaining).toBeLessThanOrEqual(7/3+dt+1/60)
      expect(g.state.walked).toBeCloseTo(7,5)
    }
  })
  it('never moves faster while keys flip every frame',() => {
    const g = createEngine(intro,'quick')
    const keys = [p(1,0),p(-1,0),p(1,1),p(0,1),p(-1,-1),p(0,0),p(1,-1)]
    for (let i = 0; i < 900; i++) {
      const was = {...g.state.player}
      if (i%5 === 0) g.walkTo(p(14+i%12,15))
      g.tick(1/60,keys[i%keys.length])
      expect(gap(was,g.state.player)).toBeLessThanOrEqual(3/60+1e-9)
    }
  })
  it('changes direction in the same frame the key changes',() => {
    const g = createEngine(intro,'quick')
    for (let i = 0; i < 30; i++) g.tick(1/60,p(1,0))
    const {x} = g.state.player
    g.tick(1/60,p(-1,0))
    expect(g.state.player.x).toBeCloseTo(x-3/60)
  })
})
