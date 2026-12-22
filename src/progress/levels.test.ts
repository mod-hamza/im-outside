import {test,expect} from 'vitest'
import {createProgress} from './index'
import {journey} from './levels'
import {orders} from '../world/orders'
import {createEngine} from '../engine'

test('levels use unique best stamps, respect version and keep Daily separate',()=>{
  let saved=''
  const store={getItem:()=>saved||null,setItem:(_k:string,x:string)=>{saved=x}}
  const progress=createProgress(store)
  const win=(i:number,daily=false,live=false)=>{
    const run=createEngine(orders[i],daily?'daily':'quick').state
    run.phase='won'
    run.remaining=30
    progress.record(run,live)
  }
  win(0,true)
  expect(journey(orders,progress)).toMatchObject({next:0,total:0})
  win(0);win(0,false,true);win(2)
  expect(journey(orders,createProgress(store))).toMatchObject({next:1,total:6})
  expect(progress.stamps({...orders[0],map:{...orders[0].map,version:999}})).toBe(0)
  orders.forEach((_,i)=>win(i))
  const complete=journey(orders,progress)
  expect(complete.next).toBe(-1)
  expect(complete.total).toBe(36)
  expect(complete.unlocked).toHaveLength(5)
})
