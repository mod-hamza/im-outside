import type { Order } from '../shared'
import type { createProgress } from './index'

export const themes = [
  {at:0,name:'Dusk',id:'dusk'},
  {at:3,name:'Pistachio',id:'mint'},
  {at:9,name:'Blue hour',id:'blue'},
  {at:18,name:'Cherry soda',id:'red'},
  {at:30,name:'Golden hour',id:'sun'}
]

export function journey(orders:Order[], progress:ReturnType<typeof createProgress>){
  const stamps=orders.map(o=>progress.stamps(o))
  const next=stamps.findIndex(n=>!n)
  const total=stamps.reduce((sum,n)=>sum+n,0)
  const unlocked=themes.filter(t=>t.at<=total)
  const rank=total===3*orders.length?'Street legend':total>=18?'Local expert':total>=9?'Pathfinder':total>=3?'Explorer':'New in town'
  return {stamps,total,next,rank,unlocked}
}
