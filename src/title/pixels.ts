// Integer raster tools. Scan lines keep the same crisp edges at all CSS scales.
export function brush(c: CanvasRenderingContext2D) {
  let seed = 402
  function random(n: number) {
    seed = (seed * 16807) % 2147483647
    return Math.floor(seed / 2147483647 * n)
  }
  function box(color: string, x: number, y: number, w=1, h=1) {
    c.fillStyle = '#' + color
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  function oval(color:string, x:number, y:number, w:number, h=w) {
    for (let dy = -h; dy <= h; dy++) {
      const dx = Math.floor(w * Math.sqrt(1 - (dy / (h + .25)) ** 2))
      box(color, x - dx, y + dy, dx*2+1)
    }
  }
  function line(color:string, width:number, ...p:number[]) {
    for(let i=2; i<p.length; i+=2) {
      const x=p[i-2], y=p[i-1], dx=p[i]-x, dy=p[i+1]-y
      const steps=Math.max(Math.abs(dx),Math.abs(dy))
      for(let k=0; k<=steps; k++) box(color,x+dx*k/(steps||1),y+dy*k/(steps||1),width,width)
    }
  }
  function fill(color: string,...p:number[]) {
    const ys=p.filter((_,i)=>i%2)
    for(let y=Math.min(...ys); y<Math.max(...ys); y++) {
      const xs:number[]=[]
      for(let i=0; i<p.length; i+=2) {
        const j=(i+2)%p.length
        const y1=p[i+1],y2=p[j+1]
        if((y1<=y)!==(y2<=y)) xs.push(Math.round(p[i]+(p[j]-p[i])*(y-y1)/(y2-y1)))
      }
      xs.sort((a,b)=>a-b)
      for(let i=0; i<xs.length; i+=2) box(color,xs[i],y,xs[i+1]-xs[i])
    }
  }
  function glow(x:number,y:number,r:number,tint:string) {
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'#'+tint)
    g.addColorStop(1,'#'+tint.slice(0,6)+'00')
    c.fillStyle=g
    c.fillRect(x-r,y-r,r*2,r*2)
  }
  return {c,box,oval,line,fill,glow,random}
}

export type Brush = ReturnType<typeof brush>
