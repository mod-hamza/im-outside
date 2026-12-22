import type { Engine, Mode, Order } from '../shared'
export function createEngine(order:Order,mode:Mode):Engine {
  const s=order.map.stops.find(s=>s.id===order.start)!
  return {
    state:{order,mode,player:{...order.spawn},rider:{...s.at},facing:s.facing,stop:s.id,
      target:null,revision:0,phase:'ready',remaining:mode==='quick'?45:40,walked:0,visible:false,
      trail:[],scooterTrail:[],shortest:[],calls:0,horns:0,cooldown:0,wrongChecks:0},
    tick(){},walkTo:()=>false,turn:()=>false,charge:()=>false,honk:()=>'Very close!',inspect:()=>order.opening
  }
}
