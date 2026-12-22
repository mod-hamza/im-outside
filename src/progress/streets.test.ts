import { test,expect } from 'vitest'
import { createEngine } from '../engine'
import { scene, heading } from '../radio/rules'
import { orders } from '../world/orders'
import { createProgress } from './index'
import { journey } from './levels'
import { streets } from './streets'

test('the forty side streets retain progress independently of the main levels',()=>{
  let value=''
  const store={getItem:()=>value||null,setItem:(_:string,v:string)=>{value=v}}
  const progress=createProgress(store)
  const {entries,districts}=streets(progress)
  expect(districts).toHaveLength(10)
  for (const {order,number} of entries) {
    const engine=createEngine(order,'quick')
    expect(streets(progress).next?.number).toBe(number)
    for (const tile of engine.state.shortest.slice(1)) {
      engine.walkTo(tile)
      engine.tick(1/3,{x:0,y:0})
    }
    engine.tick(1,{x:0,y:0})
    expect(engine.state.phase).toBe('won')
    progress.record(engine.state,false)
    expect(streets(createProgress(store)).cleared).toBe(number)
  }
  expect(streets(progress).cleared).toBe(40)
  expect(journey(orders,progress).total).toBe(0)
})
test('the server recognises only the seeded orders and reachable stops',()=>{
  for(const {order} of streets(createProgress()).entries) {
    const stop=order.map.stops.find(s=>s.id===order.start)!
    const request={orderId:order.id,stop:stop.id,version:order.map.version,facing:stop.facing,
      message:'What is above you?',turnId:'test',revision:0}
    expect(scene(request)?.stop).toEqual(stop)
    expect(scene({...request,orderId:order.id+'-unknown'})).toBeNull()
    expect(scene({...request,version:0})).toBeNull()
    for(const edge of stop.edges) {
      const next={...request,stop:edge.to,facing:heading(edge,true)}
      expect(scene(next)).toBeNull()
      expect(scene({...next,revision:2})?.stop.id).toBe(edge.to)
    }
  }
})
