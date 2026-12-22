import { describe, expect, it } from 'vitest'
import type { Engine, Mode, Order, Point, Stop } from '../shared'
import { createEngine } from './index'
import { clear, route } from './grid'

const still = {x:0,y:0}
const p = (x:number,y:number):Point => ({x,y})
const stop = (id:string,x:number,to:[string,number][]):Stop => ({
  id,at:p(x,12),pickup:p(x,12),facing:'S',facts:{above:'',beside:'',across:'',sound:''},
  edges:to.map(([next,end]) => ({to:next,sign:next,path:[p(x,12),p(end,12)]}))
})
function twin(change:Partial<Order> = {}):Order {
  return {
    id:'t',start:'tea',spawn:p(20,14),opening:'',
    map:{id:'twin',name:'',version:1,par:22,pin:p(20,13),
      stops:[stop('tea',20,[['bread',6],['clinic',34]]),stop('bread',6,[['tea',20]]),stop('clinic',34,[['tea',20]])],
      grid:Array.from({length:28},(_,y) => Array.from({length:40},(_,x) =>
        y===13 && x>=7 && x<=33 ? '#' : y===12 ? '=' : y>=11 && y<=15 ? '.' : 'X').join('')),
      signs:[{x:20,y:10,icon:'tank',label:'Tank'},{x:20,y:15,icon:'fish',label:'Fish'}]},
    ...change
  }
}
const start = (mode:Mode = 'quick',change:Partial<Order> = {}) => createEngine(twin(change),mode)
function run(g:Engine,seconds:number,input = still) {
  for (let i = 0; i < Math.round(seconds*60); i++) g.tick(1/60,input)
}
function go(g:Engine,...points:Point[]) {
  for (const at of points) {
    expect(g.walkTo(at)).toBe(true)
    for (let i = 0; i < 900 && g.state.phase !== 'won' && g.state.phase !== 'lost'; i++) {
      if (Math.hypot(g.state.player.x-at.x,g.state.player.y-at.y) < 1e-6) break
      g.tick(1/60,still)
    }
  }
}

describe('wall and walking', () => {
  it('blocks movement, sight and handoff across the shared wall', () => {
    const g = start()
    run(g,5,p(0,-1))
    expect(g.state.player.y).toBeCloseTo(13.8,3)
    expect(g.state).toMatchObject({visible:false,phase:'playing'})
    expect(g.honk()).toContain('Very close')
  })
  it('measures 30 tiles to the original curb', () => {
    expect(start().state.shortest.length-1).toBe(30)
  })
  it('walks 3 tiles per second in any direction', () => {
    const a = start(), b = start()
    run(a,1,p(1,0))
    expect(a.state.player.x).toBeCloseTo(23)
    run(b,0.2,p(1,1))
    expect(b.state.walked).toBeCloseTo(0.6)
  })
  it('stays out of walls whatever the frame time', () => {
    for (const dt of [0.004,1/30,0.1,2]) {
      const g = start()
      for (let i = 0; i < 400; i++) {
        g.tick(dt,p(Math.sin(i*1.7),Math.cos(i*0.9)))
        const {x,y} = g.state.player
        for (const dx of [-0.29,0.29]) for (const dy of [-0.29,0.29])
          expect('.=').toContain(g.state.order.map.grid[Math.round(y+dy)][Math.round(x+dx)])
      }
    }
  })
  it('slides around a clipped corner into an open lane', () => {
    const g = start('quick',{spawn:p(6.4,14)})
    run(g,1,p(0,-1))
    expect(g.state.player.y).toBeLessThan(12.5)
  })
  it('does not see diagonally between two touching blocks', () => {
    expect(clear(['.X','X.'],p(0,0),p(1,1))).toBe(false)
    expect(route(['.X','X.'],p(0,0),p(1,1))).toBeNull()
  })
})

describe('tap to walk', () => {
  it('refuses walls, bounds and unseen tiles beyond the wall', () => {
    const g = start()
    for (const at of [p(20,13),p(-1,14),p(20,40),p(20,12)]) expect(g.walkTo(at)).toBe(false)
    expect(g.state.phase).toBe('ready')
  })
  it('follows, redirects and yields to the keyboard', () => {
    const g = start()
    g.walkTo(p(28,14)); run(g,1)
    expect(g.state.player.x).toBeCloseTo(23)
    g.walkTo(p(14,14)); run(g,1)
    expect(g.state.player.x).toBeCloseTo(20)
    run(g,0.5,p(1,0)); run(g,1)
    expect(g.state.player.x).toBeCloseTo(21.5)
  })
})

describe('clock', () => {
  it('waits for the first movement, then expires exactly on time', () => {
    const g = start()
    run(g,3)
    expect(g.state).toMatchObject({phase:'ready',remaining:45})
    run(g,45-1/60,p(1,0))
    expect(g.state.phase).toBe('playing')
    g.tick(1/60,still)
    expect(g.state).toMatchObject({phase:'lost',remaining:0})
    const at = {...g.state.player}
    run(g,1,p(-1,0))
    expect(g.state.player).toEqual(at)
    expect([g.turn('bread'),g.charge(),g.walkTo(p(20,14))]).toEqual([false,false,false])
  })
  it('charges one second and can end the order', () => {
    const g = start()
    expect(g.charge()).toBe(true)
    expect(g.state).toMatchObject({phase:'playing',remaining:44,calls:1})
    run(g,43)
    g.charge()
    expect(g.state).toMatchObject({phase:'lost',remaining:0})
  })
})

describe('scooter', () => {
  it('rides the 14 tile leg in 2.33 seconds and rejects turns in transit', () => {
    const g = start()
    expect(g.turn('nowhere')).toBe(false)
    expect(g.turn('bread')).toBe(true)
    expect(g.state).toMatchObject({target:'bread',facing:'W',revision:1,calls:0,remaining:45})
    run(g,14/6-1/60)
    expect(g.state.target).toBe('bread')
    expect(g.turn('tea')).toBe(false)
    g.tick(1/60,still)
    expect(g.state).toMatchObject({target:null,stop:'bread',rider:p(6,12),facing:'W',revision:2})
    expect(g.state.scooterTrail).toEqual([p(20,12),p(6,12)])
  })
  it('follows a bent road without mutating the order', () => {
    const order = twin()
    order.map.stops[0].edges[0].path = [p(20,12),p(20,11),p(6,11),p(6,12)]
    const before = JSON.stringify(order)
    const g = createEngine(order,'quick')
    g.turn('bread')
    expect(g.state.facing).toBe('N')
    run(g,1)
    expect(g.state).toMatchObject({facing:'W',rider:{y:11}})
    run(g,3)
    expect(g.state.facing).toBe('S')
    expect(g.state.scooterTrail).toEqual([p(20,12),p(20,11),p(6,11),p(6,12)])
    expect(JSON.stringify(order)).toBe(before)
  })
})

describe('handoff', () => {
  it('wins on foot at the original curb', () => {
    const g = start()
    go(g,p(10,14),p(6,14),p(6,12),p(16,12),p(20,12))
    expect(g.state.phase).toBe('won')
    expect(g.state.walked).toBeGreaterThan(28)
    expect(g.state.walked).toBeLessThanOrEqual(30)
    expect(g.state.visible).toBe(true)
  })
  it('wins sooner after a turn, with a held quarter second', () => {
    const g = start('quick',{spawn:p(6,14)})
    g.turn('bread')
    go(g,p(6,12))
    expect(g.state.phase).toBe('playing')
    while (g.state.target) g.tick(1/60,still)
    run(g,0.2)
    expect(g.state.phase).toBe('playing')
    run(g,0.05)
    expect(g.state.phase).toBe('won')
  })
})

describe('limits', () => {
  it('cools the horn down in quick and allows one in daily', () => {
    const q = start(), d = start('daily')
    q.honk(); q.honk()
    expect(q.state.horns).toBe(1)
    run(q,5); q.honk()
    expect(q.state.horns).toBe(2)
    expect(d.state.remaining).toBe(40)
    d.honk(); run(d,6); d.honk()
    expect(d.state.horns).toBe(1)
    expect([d.charge(),d.charge()]).toEqual([true,false])
    expect(d.state).toMatchObject({calls:1,remaining:39})
  })
  it('gives distance bands and a broad side only', () => {
    expect(start('quick',{spawn:p(12,14)}).honk()).toBe('Beep! Nearby, towards the right.')
    expect(start('quick',{spawn:p(36,14)}).honk()).toBe('Faint beep. Far off, towards the left.')
  })
  it('counts one wrong check per curb, and reads signs free', () => {
    const g = start()
    expect(g.inspect()).toBe('The sign says Fish.')
    expect(g.state.wrongChecks).toBe(0)
    const b = start('quick',{spawn:p(6,12)})
    expect(b.inspect()).toBe('No rider at this curb.')
    b.inspect()
    expect(b.state.wrongChecks).toBe(1)
    b.turn('bread')
    b.inspect()
    expect(b.state.wrongChecks).toBe(1)
  })
  it('restarts clean', () => {
    const order = twin(), a = createEngine(order,'quick')
    const fresh = JSON.stringify(createEngine(order,'quick').state)
    a.turn('bread'); a.charge(); a.honk(); run(a,4,p(1,0))
    expect(JSON.stringify(createEngine(order,'quick').state)).toBe(fresh)
  })
})
