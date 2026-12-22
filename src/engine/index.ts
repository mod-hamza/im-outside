import type { Engine, Mode, Order, Point, Run, Stop } from '../shared'
import { clear, explore, gap, heading, key, open, route, tileOf, toward } from './grid'

const STEP = 1/60
const WALK = 3
const RIDE = 4
const BODY = 0.3 // half the player's width in tiles
const SIGHT = 6
const EXPLORE = 12
const REACH = 1.25
const HOLD = 0.25
const CALL_COST = 2
const HORN_WAIT = 5
const TINY = 1e-9

// Snaps rounding residue so clocks reach exactly zero.
const spend = (left:number,by:number) => left-by < TINY ? 0 : left-by

export function createEngine(order:Order,mode:Mode):Engine {
  const {grid,stops,signs} = order.map
  const find = (id:string) => stops.find(s => s.id === id)
  const first = find(order.start)
  if (!first) throw new Error('Unknown start '+order.start)

  const state:Run = {
    order,mode,player:{...order.spawn},rider:{...first.at},facing:first.facing,stop:first.id,
    target:null,revision:0,phase:'ready',remaining:mode==='quick'?45:40,walked:0,visible:false,
    trail:[{...order.spawn}],scooterTrail:[{...first.at}],
    shortest:route(grid,order.spawn,first.pickup) ?? [],calls:0,horns:0,cooldown:0,wrongChecks:0
  }
  const known = new Set<string>()
  const checked = new Set<string>()
  let path:Point[] = []
  let wish:Point | null = null // A tapped street the player has not seen yet.
  let ride:Point[] = []
  let overlap = 0
  let seenFrom = tileOf(state.player)
  explore(grid,seenFrom,EXPLORE,known)
  look()

  const over = () => state.phase === 'won' || state.phase === 'lost'

  function look() {
    state.visible = gap(state.player,state.rider) <= SIGHT && clear(grid,state.player,state.rider)
  }

  function mark(trail:Point[],p:Point,spacing:number) {
    if (gap(trail[trail.length-1],p) > spacing) trail.push({...p})
  }

  function finish(phase:'won' | 'lost') {
    state.phase = phase
    path = []
    mark(state.trail,state.player,TINY)
    mark(state.scooterTrail,state.rider,TINY)
  }

  function fits(x:number,y:number) {
    for (const dx of [-BODY,BODY]) for (const dy of [-BODY,BODY]) {
      if (!open(grid,Math.round(x+dx),Math.round(y+dy))) return false
    }
    return true
  }

  // Moves one axis and stops flush against a wall.
  function shift(axis:'x' | 'y',by:number) {
    if (!by) return
    const p = state.player
    const next = {...p,[axis]:p[axis]+by}
    if (fits(next.x,next.y)) { p[axis] = next[axis]; return }
    const flush = Math.round(p[axis])+Math.sign(by)*(0.5-BODY-1e-6)
    if ((flush-p[axis])*by > 0 && Math.abs(flush-p[axis]) <= Math.abs(by)) p[axis] = flush
  }

  function steer(input:Point,length:number,budget:number) {
    const p = state.player, scale = budget/Math.max(1,length)
    const was = {...p}
    shift('x',input.x*scale)
    shift('y',input.y*scale)
    if (gap(was,p) > TINY || (input.x && input.y)) return
    // Clipping a corner while the lane ahead is open slides the player into that lane.
    const t = tileOf(p)
    if (!open(grid,t.x+Math.sign(input.x),t.y+Math.sign(input.y))) return
    const axis = input.x ? 'y' : 'x', off = t[axis]-p[axis], most = length*scale
    shift(axis,Math.max(-most,Math.min(most,off)))
  }

  function follow(at:Point,points:Point[],budget:number,leg?:(to:Point) => void,arrive?:() => void) {
    while (points.length && budget > TINY) {
      const to = points[0], left = gap(at,to)
      if (left > TINY) leg?.(to)
      if (left <= budget+TINY) {
        at.x = to.x; at.y = to.y
        budget -= left
        points.shift()
        arrive?.()
      } else {
        at.x += (to.x-at.x)*budget/left
        at.y += (to.y-at.y)*budget/left
        budget = 0
      }
    }
    return budget
  }

  // Routes only through tiles the player has seen, so a tap never solves the way around a wall.
  // A tap on an unseen street heads for the closest seen spot, and carries on once it comes into view.
  function go(goal:Point) {
    if (!open(grid,goal.x,goal.y)) return false
    const seen = known.has(key(goal.x,goal.y))
    const near = seen ? goal : toward(grid,state.player,goal,known)
    const found = near && route(grid,state.player,near,known)
    if (!found) return false
    const p = state.player, [here,next] = found
    if (next) found[0] = next.y === here.y ? {x:p.x,y:here.y} : {x:here.x,y:p.y}
    else found.unshift({x:here.x,y:p.y})
    path = found
    wish = seen ? null : goal
    return true
  }

  // Routes only through tiles the player has seen, so a tap never solves the way around a wall.
  // A tap on an unseen street heads for the closest seen spot, and carries on once it comes into view.
  function go(goal:Point) {
    if (!open(grid,goal.x,goal.y)) return false
    const seen = known.has(key(goal.x,goal.y))
    const near = seen ? goal : toward(grid,state.player,goal,known)
    const found = near && route(grid,state.player,near,known)
    if (!found) return false
    const p = state.player, [here,next] = found
    if (next) found[0] = next.y === here.y ? {x:p.x,y:here.y} : {x:here.x,y:p.y}
    else found.unshift({x:here.x,y:p.y})
    path = found
    wish = seen ? null : goal
    return true
  }

  function walk(input:Point,seconds:number) {
    const was = {...state.player}
    const length = Math.hypot(input.x,input.y)
    if (length > 0) {
      path = []
      wish = null
      steer(input,length,WALK*seconds)
      state.walked += gap(was,state.player)
    } else if (path.length) {
      follow(state.player,path,WALK*seconds)
      state.walked += Math.abs(state.player.x-was.x)+Math.abs(state.player.y-was.y)
    }
    if (gap(was,state.player) <= TINY) return
    if (state.phase === 'ready') state.phase = 'playing'
    mark(state.trail,state.player,0.25)
    const t = tileOf(state.player)
    if (t.x !== seenFrom.x || t.y !== seenFrom.y) {
      seenFrom = t
      explore(grid,t,EXPLORE,known)
      if (wish && known.has(key(wish.x,wish.y))) go(wish)
    }
  }

  // Returns how much of this step the rider spent parked.
  function drive(seconds:number) {
    if (state.target === null) return seconds
    const left = follow(state.rider,ride,RIDE*seconds,to => { state.facing = heading(state.rider,to) },
      () => mark(state.scooterTrail,state.rider,TINY))
    if (ride.length) return 0
    state.stop = state.target
    state.target = null
    state.revision++
    return left/RIDE
  }

  const reaches = (at:Point,s:Stop) => gap(at,s.pickup) <= REACH && clear(grid,at,s.pickup)

  function step(seconds:number,input:Point) {
    const was = {...state.player}
    walk(input,seconds)
    state.cooldown = spend(state.cooldown,seconds)
    if (state.phase !== 'playing') return
    const parked = drive(seconds)
    look()
    state.remaining = spend(state.remaining,seconds)
    const stop = find(state.stop)!
    // Only time that both have spent at the curb counts, not the whole step in which one arrives.
    const together = state.target === null && reaches(was,stop) && reaches(state.player,stop)
    overlap = together && clear(grid,stop.pickup,state.rider) ? overlap+parked : 0
    if (overlap >= HOLD-TINY) finish('won')
    else if (state.remaining === 0) finish('lost')
  }

  return {
    state,
    tick(seconds,input) {
      if (!(seconds > 0) || !Number.isFinite(seconds) || !Number.isFinite(input.x+input.y)) return
      const steps = Math.max(1,Math.ceil(seconds/STEP-TINY)), size = seconds/steps
      for (let i = 0; i < steps && !over(); i++) step(Math.min(size,state.remaining),input)
    },
    walkTo: point => !over() && go(tileOf(point)),
    turn(to) {
      if (over() || state.target !== null) return false
      const edge = find(state.stop)!.edges.find(e => e.to === to)
      if (!edge || !find(to) || !edge.path.length) return false
      ride = edge.path.map(p => ({...p}))
      state.target = to
      state.revision++
      state.phase = 'playing'
      overlap = 0
      const next = ride.find(p => gap(p,state.rider) > TINY)
      if (next) state.facing = heading(state.rider,next)
      return true
    },
    charge() {
      if (over() || (mode === 'daily' && state.calls >= 1)) return false
      state.phase = 'playing'
      state.calls++
      state.remaining = Math.max(0,state.remaining-CALL_COST)
      if (state.remaining === 0) finish('lost')
      return true
    },
    honk() {
      if (over()) return 'This order is finished.'
      if (mode === 'daily' && state.horns >= 1) return 'One horn per Daily Delivery. Ask about a landmark instead.'
      if (state.cooldown > 0) return `Horn ready in ${Math.ceil(state.cooldown)} s.`
      state.horns++
      state.cooldown = HORN_WAIT
      const far = gap(state.player,state.rider)
      if (far < 5) return 'Beep! Very close!'
      const dx = state.rider.x-state.player.x, dy = state.rider.y-state.player.y
      const side = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'bottom' : 'top')
      return far <= 12 ? `Beep! Nearby, towards the ${side}.` : `Faint beep. Far off, towards the ${side}.`
    },
    inspect() {
      if (over()) return 'This order is finished.'
      const near = <T>(items:T[],at:(item:T) => Point) =>
        items.slice().sort((a,b) => gap(state.player,at(a))-gap(state.player,at(b)))[0]
      const sign = near(signs.filter(s => gap(state.player,s) <= 2 && clear(grid,state.player,s,true)),s => s)
      const says = sign ? `The sign says ${sign.label}.` : ''
      const curb = near(stops.filter(s => reaches(state.player,s)),s => s.pickup)
      if (!curb) return says || 'Nothing to read here. Get closer to a sign or curb.'
      let found = 'No rider at this curb.'
      if (curb.id === state.target) found = 'Your rider is heading for this curb.'
      else if (curb.id === state.stop) found = state.target ? 'Your rider just left this curb.' : 'Your rider is here!'
      else if (!checked.has(curb.id+state.revision)) {
        checked.add(curb.id+state.revision)
        state.wrongChecks++
      }
      return says ? says+' '+found : found
    }
  }
}
