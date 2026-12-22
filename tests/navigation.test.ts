import { describe, expect, it } from 'vitest'
import { createEngine } from '../src/engine'
import type { District, Engine, Order, Point } from '../src/shared'
import { orders } from '../src/world/orders'

const still = {x:0,y:0}
const p = (x:number,y:number):Point => ({x,y})
const gap = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y)
const maps = [...new Map(orders.map(o => [o.map.id,o.map])).values()]

// Repeatable random numbers, so a failure always replays.
function random(seed:number) {
  return () => {
    seed = (seed+0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15),1 | seed)
    t = (t+Math.imul(t ^ (t >>> 7),61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0)/4294967296
  }
}
// The rider waits in a sealed room, so an order never ends early.
function world(grid:string[],spawn:Point):Order {
  const width = grid[0].length
  const at = p(width+1,1)
  const sealed = ['X'.repeat(width+3),...grid.slice(1).map((r,i) => r+(i === 0 ? 'X=X' : 'XXX'))]
  const map:District = {id:'test',name:'',version:1,par:22,pin:at,signs:[],grid:sealed,
    stops:[{id:'away',at,pickup:at,facing:'S',facts:{above:'',beside:'',across:'',sound:''},edges:[]}]}
  return {id:'test',map,spawn,start:'away',opening:''}
}
const isOpen = (grid:string[],x:number,y:number) => '.='.includes(grid[y]?.[x] ?? 'X')
const floors = (grid:string[]) => grid.flatMap((row,y) => [...row].flatMap((_,x) => isOpen(grid,x,y) ? [p(x,y)] : []))

// Every corner of the player's body must stand on open ground.
function assertClear(g:Engine) {
  const {player,order} = g.state
  for (const dx of [-0.299,0.299]) for (const dy of [-0.299,0.299]) {
    if (!isOpen(order.map.grid,Math.round(player.x+dx),Math.round(player.y+dy)))
      throw new Error(`Body inside a wall at ${player.x}, ${player.y}`)
  }
}
function tick(g:Engine,dt:number,input:Point) {
  const from = {...g.state.player}
  g.tick(dt,input)
  assertClear(g)
  if (gap(from,g.state.player) > 3*dt+1e-6) throw new Error('Moved faster than 3 tiles per second')
}
// Samples the straight line between two points, independent of the engine's sight check.
function plainView(grid:string[],a:Point,b:Point) {
  for (let i = 0; i <= 400; i++) for (const wide of [-0.02,0.02]) {
    // Two nearby lines, so a view never squeezes between blocks that touch at a corner.
    const x = a.x+(b.x-a.x)*i/400, y = a.y+(b.y-a.y)*i/400
    if (!isOpen(grid,Math.round(x+wide),Math.round(y-wide)) || !isOpen(grid,Math.round(x+wide),Math.round(y+wide))) return false
  }
  return gap(a,b) <= 11
}
// Lets a tapped route finish. A route ends on a tile centre, and exactly on the tap if it was in view.
function arrive(g:Engine,to:Point,from = {...g.state.player}):boolean {
  for (let i = 0; i < 1500; i++) {
    const was = {...g.state.player}
    tick(g,1/60,still)
    if (gap(was,g.state.player) < 1e-9) break
  }
  const {x,y} = g.state.player
  if (gap(g.state.player,p(Math.round(x),Math.round(y))) > 1e-5) throw new Error(`Stuck at ${x}, ${y}`)
  const there = gap(g.state.player,to) < 1e-5
  if (!there && plainView(g.state.order.map.grid,p(Math.round(from.x),Math.round(from.y)),to))
    throw new Error(`Stopped at ${x}, ${y} with ${to.x}, ${to.y} in view of ${from.x}, ${from.y}`)
  return there
}
function maze(next:() => number):string[] {
  const w = 21, h = 15
  const cells = Array.from({length:h},() => Array<string>(w).fill('#'))
  const stack = [p(1,1)]
  cells[1][1] = '.'
  while (stack.length) {
    const at = stack[stack.length-1]
    const ways = [p(2,0),p(-2,0),p(0,2),p(0,-2)].filter(d => cells[at.y+d.y]?.[at.x+d.x] === '#')
    if (!ways.length) { stack.pop(); continue }
    const d = ways[Math.floor(next()*ways.length)]
    cells[at.y+d.y/2][at.x+d.x/2] = '.'
    cells[at.y+d.y][at.x+d.x] = '.'
    stack.push(p(at.x+d.x,at.y+d.y))
  }
  // A few extra holes make loops and open corners.
  for (let i = 0; i < 25; i++) cells[1+Math.floor(next()*(h-2))][1+Math.floor(next()*(w-2))] = '.'
  return cells.map(r => r.join(''))
}
// Holds random keys, taps, redirects mid-route, then follows the last route to its end.
function play(grid:string[],seed:number) {
  const next = random(seed), spots = floors(grid)
  const pick = () => spots[Math.floor(next()*spots.length)]
  const g = createEngine(world(grid,pick()),'quick')
  let arrived = 0
  for (let round = 0; round < 12 && g.state.phase !== 'lost'; round++) {
    const keys = p(Math.floor(next()*3)-1,Math.floor(next()*3)-1)
    for (let i = next()*40; i > 0; i--) tick(g,next() < 0.1 ? 0.1 : 1/60,keys)
    let to:Point | null = null, from = p(0,0)
    for (let taps = 0; taps < 3; taps++) {
      const spot = pick()
      if (!g.walkTo(spot)) continue
      to = spot
      from = {...g.state.player}
      if (taps < 2) for (let i = next()*25; i > 0; i--) tick(g,1/60,still)
    }
    if (to && g.state.remaining > 26) arrived += Number(arrive(g,to,from))
  }
  return arrived
}

describe('random keyboard and tap play',() => {
  it.each(maps.map(m => [m.id,m] as const))('never clips or sticks in %s',(_,map) => {
    let arrived = 0
    for (let seed = 1; seed <= 60; seed++) arrived += play(map.grid,seed)
    expect(arrived).toBeGreaterThan(60)
  })
  it('never clips or sticks in one-tile mazes',() => {
    let arrived = 0
    for (let seed = 1; seed <= 150; seed++) arrived += play(maze(random(seed)),seed)
    expect(arrived).toBeGreaterThan(150)
  })
})

const corner = [
  '#######',
  '#.....#',
  '#.###.#',
  '#.###.#',
  '#.....#',
  '#######'
]

describe('taps beside corners',() => {
  it('rounds a corner from any resting offset the keyboard can leave',() => {
    for (const keys of [p(1,0),p(-1,0),p(0,1),p(0,-1),p(1,1),p(1,-1),p(-1,1),p(-1,-1)]) {
      for (let held = 0; held <= 40; held += 1) {
        const g = createEngine(world(corner,p(1,3)),'quick')
        for (let i = 0; i < held; i++) tick(g,1/60,keys)
        for (const to of [p(4,4),p(1,1)]) if (g.walkTo(to)) arrive(g,to)
      }
    }
  })
  it('redirects at every moment of a turn without clipping or doubling back',() => {
    for (let after = 0; after < 110; after++) {
      const g = createEngine(world(corner,p(1,2)),'quick')
      g.walkTo(p(1,4)); arrive(g,p(1,4))
      expect(g.walkTo(p(4,4))).toBe(true)
      for (let i = 0; i < Math.min(after,55); i++) tick(g,1/60,still)
      g.walkTo(p(1,2))
      const {x,y} = g.state.player
      const before = g.state.walked
      expect(arrive(g,p(1,2))).toBe(true)
      expect(g.state.walked-before).toBeLessThanOrEqual(Math.abs(x-1)+Math.abs(y-2)+1e-6)
    }
  })
  it('takes the shortest legal walk, never the diagonal',() => {
    const g = createEngine(world(['#####','#..##','##..#','#####'],p(1,1)),'quick')
    expect(g.walkTo(p(3,2))).toBe(true)
    expect(arrive(g,p(3,2))).toBe(true)
    expect(g.state.walked).toBeCloseTo(3)
    const blocked = createEngine(world(['#####','#.###','##..#','#####'],p(1,1)),'quick')
    expect(blocked.walkTo(p(2,2))).toBe(false)
  })
  it('accepts a tap on any tile in plain view',() => {
    for (const order of orders) {
      const {grid} = order.map, {x,y} = order.spawn
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) for (let n = 1; n <= 10; n++) {
        if (!isOpen(grid,x+dx*n,y+dy*n)) break
        expect(createEngine(order,'quick').walkTo(p(x+dx*n,y+dy*n))).toBe(true)
      }
    }
  })
})

describe('taps on streets not seen yet',() => {
  it('heads for the closest seen spot, then carries on once the street is in view',() => {
    const g = createEngine(world(corner,p(1,1)),'quick')
    expect(g.walkTo(p(4,4))).toBe(true)
    expect(arrive(g,p(4,4))).toBe(true)
  })
  it('forgets the tapped street when a key is pressed',() => {
    const g = createEngine(world(corner,p(1,1)),'quick')
    g.walkTo(p(4,4))
    for (let i = 0; i < 10; i++) tick(g,1/60,still)
    tick(g,1/60,p(0,1))
    const rest = {...g.state.player}
    for (let i = 0; i < 60; i++) tick(g,1/60,still)
    expect(g.state.player).toEqual(rest)
  })
  it('never leads around the Twin Gates wall, however often the far side is tapped',() => {
    const intro = orders.find(o => o.id === 'twin-intro')!
    for (let x = 12; x <= 28; x++) {
      const g = createEngine(intro,'quick')
      for (let taps = 0; taps < 6; taps++) {
        g.walkTo(p(x,12))
        for (let i = 0; i < 180; i++) tick(g,1/60,still)
      }
      expect(g.state.player.y).toBeCloseTo(14)
      expect(Math.abs(g.state.player.x-x)).toBeLessThanOrEqual(2)
      expect(g.state.visible).toBe(false)
      expect(g.walkTo(p(x,12))).toBe(false)
    }
  })
  it('answers most street taps on a phone screen from every spawn',() => {
    for (const order of orders) {
      const {x,y} = order.spawn
      let streets = 0, refused = 0
      for (let dy = -8; dy <= 8; dy++) for (let dx = -6; dx <= 6; dx++) {
        if (!isOpen(order.map.grid,x+dx,y+dy)) continue
        streets++
        if (!createEngine(order,'quick').walkTo(p(x+dx,y+dy))) refused++
      }
      // The rest sit straight across a wall or a block of stalls, where a bump is the right answer.
      expect([order.id,refused/streets < 0.45]).toEqual([order.id,true])
    }
  })
  it('still refuses walls and buildings',() => {
    const g = createEngine(world(corner,p(1,1)),'quick')
    for (const to of [p(3,2),p(0,0),p(-4,2),p(3,40)]) expect(g.walkTo(to)).toBe(false)
  })
})

describe('keys beside corners',() => {
  it('turns into a one-tile opening even when a little early or late',() => {
    // The opening is the middle column. The player is off-centre by up to 0.45 of a tile.
    const lane = ['#######','###.###','###.###','#.....#','#######']
    for (let off = -0.45; off <= 0.45; off += 0.05) {
      const g = createEngine(world(lane,p(3+off,3)),'quick')
      for (let i = 0; i < 60; i++) tick(g,1/60,p(0,-1))
      expect(g.state.player.y).toBeLessThan(1.5)
    }
  })
  it('keeps sliding along a wall while a diagonal is held',() => {
    const g = createEngine(world(corner,p(1,1)),'quick')
    for (let i = 0; i < 60; i++) tick(g,1/60,p(1,1))
    expect(g.state.player.y+g.state.player.x).toBeGreaterThan(3)
    expect(g.state.walked).toBeCloseTo(3/Math.SQRT2,0)
  })
  it('cancels a route at once and does not resume it',() => {
    const g = createEngine(world(corner,p(1,1)),'quick')
    g.walkTo(p(5,1))
    for (let i = 0; i < 20; i++) tick(g,1/60,still)
    for (let i = 0; i < 6; i++) tick(g,1/60,p(-1,0))
    const rest = {...g.state.player}
    for (let i = 0; i < 30; i++) tick(g,1/60,still)
    expect(g.state.player).toEqual(rest)
  })
  it('keeps a held key against a wall from starting the clock',() => {
    const g = createEngine(world(corner,p(1.2-1e-6,3)),'quick')
    for (let i = 0; i < 60; i++) tick(g,1/60,p(1,0))
    expect(g.state).toMatchObject({phase:'ready',remaining:45,walked:0})
  })
})
