import { generatedOrders } from '../world/generated'
import type { createProgress } from './index'

export function streets(progress:ReturnType<typeof createProgress>){
  const entries=generatedOrders.map((order,i)=>({order,number:i+1,stamps:progress.stamps(order)}))
  const districts=[...new Set(entries.map(e=>e.order.map))].map(map=>({
    map, runs:entries.filter(e=>e.order.map===map)
  }))
  const cleared=entries.filter(e=>e.stamps>0).length
  const next=entries.find(e=>!e.stamps) ?? entries.find(e=>e.stamps<3)
  return {entries,districts,cleared,next}
}
