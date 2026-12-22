import type { View } from '../shared'
export function createView(canvas:HTMLCanvasElement):View {
  const c=canvas.getContext('2d')!
  return {draw(_run,ms){
    function box(x:number,y:number,w:number,h:number,color:string){
      c.fillStyle=color
      c.fillRect(x,y,w,h)
    }
    box(0,0,320,144,'#8673c9')
    box(242,16,26,26,'#ffd35a')
    for(let i=0;i<10;i++){
      const y=32+i%3*8
      box(i*36,y,34,68,i%2?'#ffc282':'#f8dfb4')
      box(i*36-1,y,36,4,'#b55a55')
      for(let j=0;j<2;j++)box(i*36+5+j*15,y+11,9,12,'#46516a')
    }
    box(0,79,320,27,'#bc6754')
    box(0,106,320,38,'#46516a')
    for(const x of [60,220]){
      box(x,72,40,34,'#172039')
      box(x+3,75,34,31,'#257569')
      c.fillStyle='#fff5d8';c.font='bold 20px monospace';c.fillText('2',x+14,98)
    }
    const y=54+Math.round(Math.sin(ms/260)*2)
    box(151,y,18,19,'#ff7847');box(156,y+18,8,6,'#ff7847');box(157,y+6,6,6,'#172039')
    for(let x=0;x<320;x+=30)box(x,126,15,2,'#f8dfb4')
  },tile:()=>({x:0,y:0})}
}
