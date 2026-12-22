import type { Order, Stop, Point } from '../shared'
const p = (x:number,y:number):Point => ({x,y})
function stop(id:string, x:number, above:string, beside:string):Stop {
  return {id,at:p(x,12),pickup:p(x,12),facing:'S',facts:{above,beside,across:'A brick wall',sound:'Street traffic'},edges:[]}
}
const tea = stop('tea',20,'Yellow water tank with a ladder','Tea stall')
const bread = stop('bread',6,'Bread sign','Bakery')
const clinic = stop('clinic',34,'Green cross','Clinic')
for (const s of [bread,clinic]) {
  tea.edges.push({to:s.id,sign:s.facts.beside,path:[tea.at,s.at]})
  s.edges.push({to:tea.id,sign:'Tea stall',path:[s.at,tea.at]})
}
export const orders:Order[] = [{
  id:'twin-intro',start:'tea',spawn:p(20,14),opening:"I'm outside. Gate 2, beside the tea stall.",
  map:{id:'twin',name:'Twin Gates',version:1,par:22,pin:p(20,13),stops:[tea,bread,clinic],
    grid:Array.from({length:28},(_,y)=>Array.from({length:40},(_,x)=>
      y===13 && x>=7 && x<=33 ? '#' : y===12 ? '=' : y>=11 && y<=15 ? '.' : 'X').join('')),
    signs:[{x:20,y:11,icon:'tank',label:'Gate 2'},{x:20,y:15,icon:'fish',label:'Gate 2'},
      {x:6,y:11,icon:'bread',label:'Bakery'},{x:34,y:11,icon:'cross',label:'Clinic'}]
  }
}]
