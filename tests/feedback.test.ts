import { expect, test } from 'vitest'
import { createEngine } from '../src/engine'
import { backtracks } from '../src/engine/backtracks'
import { satisfaction } from '../src/progress/feedback'
import { present, summarize } from '../src/progress/score'
import { orders } from '../src/world/orders'

const east = { x:1, y:0 }, west = { x:-1, y:0 }

test('a sustained backtrack counts once even if it spans a corner', () => {
  const turns = backtracks({x:0,y:0})
  const tiles = [[1,0],[2,0],[2,1],[2,2],[2,1],[2,0],[1,0],[0,0]]
  const results = tiles.map(([x,y]) => turns.step({x,y}))
  expect(results).toEqual([false,false,false,false,false,true,false,false])
})

test('two genuine backtracks leave route stamps and wrong curb checks alone', () => {
  const game = createEngine(orders[0],'quick')
  game.tick(1,east)
  game.tick(1,west)
  game.tick(1,east)
  game.tick(1,west)
  expect(game.state).toMatchObject({wrongTurns:2,wrongChecks:0})
  expect(game.charge() && game.turn('bread')).toBe(true)
  game.tick(14/3,west)
  game.tick(2/3,{x:0,y:-1})
  expect(game.state).toMatchObject({phase:'won',wrongTurns:2,wrongChecks:0})
  expect(present(summarize(game.state,false,'')).stamps).toBe(3)
})

test('a correction, blocked input and redirect do not count as wrong turns', () => {
  const game = createEngine(orders[0],'quick')
  game.tick(1/3,west)
  game.tick(1/3,east)
  game.tick(1,{x:0,y:-1})
  game.tick(1,east)
  expect(game.turn('bread')).toBe(true)
  game.tick(1,west)
  expect(game.state.wrongTurns).toBe(0)
})

test('a tap route can backtrack, rejected directions do not erase it', () => {
  const game = createEngine(orders[0],'quick')
  expect(game.walkTo({x:24,y:14})).toBe(true)
  game.tick(2,{x:0,y:0})
  expect(game.turn('unknown')).toBe(false)
  expect(game.walkTo(orders[0].spawn)).toBe(true)
  game.tick(2,{x:0,y:0})
  expect(game.state.wrongTurns).toBe(1)
})

test('satisfaction follows time, par and the outcome independently of calls and stamps', () => {
  const rating = (tenths:number, stamps = 2) => satisfaction({tenths,stamps,par:22,parBeaten:tenths<220})
  expect(rating(110)).toBe('Delighted')
  expect(rating(111)).toBe('Happy')
  expect(rating(219)).toBe('Happy')
  expect(rating(220)).toBe('Relieved')
  expect(rating(450,1)).toBe('Relieved')
  expect(rating(450,0)).toBe('Disappointed')
})
