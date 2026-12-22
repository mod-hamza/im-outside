import {test,expect} from 'vitest'
import {createEngine} from './index'
import {orders} from '../world/orders'
import {generatedOrders} from '../world/generated'

const west={x:-1,y:0}, north={x:0,y:-1}, still={x:0,y:0}

test('running changes only customer speed and stops on release',()=>{
  const game=createEngine(orders[0],'quick')
  const s=game.state
  game.tick(2,still,true)
  expect([s.phase,s.running,s.remaining]).toEqual(['ready',false,45])
  expect(game.charge() && game.turn('bread')).toBe(true)
  game.honk()
  game.tick(1,west,true)
  expect(s.walked).toBeCloseTo(4.5)
  expect(s.running).toBe(true)
  expect(s.rider.x).toBeCloseTo(16)
  expect(s.cooldown).toBeCloseTo(4)
  expect(s.remaining).toBeCloseTo(42)
  game.tick(1,west)
  expect(s.walked).toBeCloseTo(7.5)
  expect(s.running).toBe(false)
  game.tick(6.5/4.5,west,true)
  game.tick(2/4.5,north,true)
  game.tick(.3,still)
  expect(s.phase).toBe('won')
})

test('sprinting against the starting wall cannot cross or deliver through it',()=>{
  const game=createEngine(orders[0],'quick')
  game.tick(10,north,true)
  expect(game.state.player.y).toBeGreaterThanOrEqual(13.8)
  expect(game.state.visible).toBe(false)
  expect(game.state.phase).toBe('playing')
  game.tick(1,north,true)
  expect(game.state.running).toBe(false)
})

test('tap paths can accelerate and slow down mid-stride',()=>{
  const game=createEngine(orders[0],'quick')
  expect(game.walkTo({x:14,y:14})).toBe(true)
  game.tick(.5,still,true)
  expect(game.state.walked).toBeCloseTo(2.25)
  game.tick(.5,still)
  expect(game.state.walked).toBeCloseTo(3.75)
  game.tick(1,still,true)
  expect(game.state.walked).toBeCloseTo(6)
})

test('all 52 deliveries are reachable at running speed on the short clock',()=>{
  for(const order of [...orders,...generatedOrders]){
    const g=createEngine(order,'daily')
    const path=g.state.shortest
    for(let i=1;i<path.length;i++) {
      const a=path[i-1], b=path[i]
      g.tick(1/4.5,{x:b.x-a.x,y:b.y-a.y},true)
    }
    g.tick(.3,still)
    expect(g.state.phase,order.id).toBe('won')
    expect(g.state.remaining).toBeGreaterThan(0)
  }
})
