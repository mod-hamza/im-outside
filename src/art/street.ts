import type { District, Order, Point } from '../shared'
import { landmark } from './landmarks'
import { brush, cream, ink, noise, type Brush } from './pixels'

export const T = 16
export const lip = 5
const paints = [
  {wall:'#f8dfb4',shade:'#d8b48e',trim:'#b8675c',roof:'#94697d'}, {wall:'#e79a80',shade:'#c0746c',trim:'#ffe1b0',roof:'#6b6590'},
  {wall:'#84b5a6',shade:'#5f8f8a',trim:'#f8dfb4',roof:'#a06f6c'}, {wall:'#b9a5da',shade:'#9180bd',trim:'#fff2d8',roof:'#5c6c8f'},
  {wall:'#edc06e',shade:'#c99350',trim:'#7c4a5c',roof:'#7a6391'}, {wall:'#dba0a4',shade:'#b57984',trim:'#fff2d8',roof:'#5f7a8c'}
]
type Lot = { x:number; y:number; w:number; h:number }
export type Street = { ground:HTMLCanvasElement; over:HTMLCanvasElement; steam:Point[]; laundry:Point[]; birds:Point[]; width:number; height:number }

/** Splits building cells into house-sized lots so a plain grid still reads as a neighbourhood. */
export function lots(grid:string[]):Lot[] {
  const found:Lot[] = [], open = new Map<string,Lot>()
  for (let x=0;x<=grid[0].length;x++) {
    const runs:[number,number][] = []
    for (let y=0;y<grid.length;y++) if (grid[y][x]==='X') {
      const top = y
      while (grid[y+1]?.[x]==='X') y++
      runs.push([top,y+1])
    }
    const keys = new Set(runs.map(r => r.join()))
    for (const [key,lot] of open) if (!keys.has(key) || lot.w >= 4+Math.floor(noise(lot.x,lot.y)*3)) {
      found.push(lot); open.delete(key)
    }
    for (const [top,bottom] of runs) {
      const lot = open.get(`${top},${bottom}`)
      if (lot) lot.w++
      else open.set(`${top},${bottom}`,{x,y:top,w:1,h:bottom-top})
    }
  }
  return found.flatMap(lot => {
    const rows = Math.max(1,Math.round(lot.h/6)), cut = (i:number) => Math.round(lot.h*i/rows)
    return Array.from({length:rows},(_,i) => ({...lot,y:lot.y+cut(i),h:cut(i+1)-cut(i)}))
  })
}

function paving({box}:Brush,x:number,y:number) {
  const px = x*T, py = y*T
  box(px,py,T,T,'#8f7a94')
  for (let j=0;j<2;j++) for (let i=-1;i<2;i++) {
    const n = noise(x*2+i,y*2+j,2), left = Math.max(0,i*8+j*4), right = Math.min(T,i*8+j*4+7)
    if (right>left) {
      box(px+left,py+j*8,right-left,7,n>.72 ? '#bb9ba2' : n>.3 ? '#b0919d' : '#a58797')
      box(px+left,py+j*8,right-left,1,'#c6a8aa')
    }
  }
  const n = noise(x,y,9)
  if (n>.93) { box(px+4,py+5,1,3,'#7c6a85'); box(px+5,py+8,3,1,'#7c6a85'); box(px+8,py+9,1,4,'#7c6a85') }
  else if (n>.87) { box(px+5,py+6,2,1,'#e8a04c'); box(px+10,py+11,2,1,'#c96a4a'); box(px+8,py+3,1,2,'#e8a04c') }
}

function asphalt({box,disc}:Brush,grid:string[],x:number,y:number) {
  const px = x*T, py = y*T, road = (i:number,j:number) => grid[y+j]?.[x+i]==='='
  box(px,py,T,T,'#46516a')
  for (let i=0;i<9;i++) box(px+noise(x,y,i+20)*15,py+noise(x,y,i+40)*15,1+i%2,1,i%3 ? '#3f4960' : '#566280')
  const n = noise(x,y,5)
  if (n>.94) { disc(px+8,py+8,5,'#343d55'); disc(px+8,py+8,4,'#5c6885'); for (let i=5;i<12;i+=2) box(px+5,py+i,7,1,'#46516a') }
  else if (n<.07) { box(px+2,py+5,11,5,'#5d6f9c'); box(px+4,py+4,7,7,'#5d6f9c'); box(px+4,py+6,5,1,'#a9b7e0') }
  const across = road(-1,0) && road(1,0), along = road(0,-1) && road(0,1)
  if (across && !road(0,-1) && !road(0,1) && x%2) box(px+2,py+7,12,2,'#d9c6a4')
  if (along && !road(-1,0) && !road(1,0) && y%2) box(px+7,py+2,2,12,'#d9c6a4')
  const kerb = '#d6bba9', edge = '#2f3850'
  if (!road(0,-1)) { box(px,py,T,2,kerb); box(px,py+2,T,1,edge) }
  if (!road(0,1)) { box(px,py+14,T,2,kerb); box(px,py+13,T,1,edge) }
  if (!road(-1,0)) { box(px,py,2,T,kerb); box(px+2,py,1,T,edge) }
  if (!road(1,0)) { box(px+14,py,2,T,kerb); box(px+13,py,1,T,edge) }
}

function pane({box}:Brush,x:number,y:number,seed:number,trim:string) {
  const lit = seed>.45
  box(x-1,y-1,10,11,trim); box(x,y,8,9,lit ? '#ffcf73' : '#3a4470'); box(x,y,8,2,lit ? '#ffe7a8' : '#56639a')
  box(x+4,y,1,9,trim)
  if (seed>.8) { box(x+1,y+4,2,5,'#a55c5a'); box(x+1,y+2,2,2,ink) }
  else if (seed>.62) box(x,y,2,9,'#e0787a')
  if (seed<.2) { box(x-3,y-1,2,11,'#4fa08c'); box(x+9,y-1,2,11,'#4fa08c') }
  box(x-2,y+10,12,1,ink)
}

function house(b:Brush,{x,y,w,h}:Lot,icons:Set<string>,laundry:Point[]) {
  const {box,disc} = b, seed = noise(x,y,11), paint = paints[Math.floor(noise(x,y,12)*paints.length)]
  const px = x*T, py = y*T, W = w*T, H = h*T, front = h<2 ? 9 : h<4 ? T : T*2, top = H-front
  box(px,py,W,H,ink); box(px+1,py+1,W-2,top,paint.trim); box(px+3,py+4,W-6,top-5,paint.roof)
  const style = noise(x,y,13), dark = '#17203926', light = '#fff2d81c'
  if (style<.4) for (let j=6;j<top-3;j+=5) for (let i=4+(j%2)*3;i<W-7;i+=6) {
    box(px+i,py+j,5,1,dark); box(px+i,py+j+1,1,3,dark); if (noise(px+i,py+j,3)>.7) box(px+i+1,py+j+1,4,3,light)
  } else if (style<.7) for (let j=6;j<top-4;j+=8) for (let i=4;i<W-8;i+=8) box(px+i,py+j,Math.min(8,W-4-i),Math.min(8,top-3-j),(i/4+j/8|0)%2+((i+4)/8+(j+2)/8|0)%2===1 ? light : '#17203912')
  else for (let j=9;j<top-3;j+=7) { box(px+4,py+j,W-8,1,dark); box(px+4,py+j+1,W-8,1,light) }
  box(px+3,py+4,W-6,3,'#17203955'); box(px+3,py+4,2,top-5,'#17203933')
  if (top>=32 && w>2) {
    const at = px+8+Math.floor(seed*(W-44)), hut = py+10
    if (seed<.36) { box(at,hut,18,17,ink); box(at+1,hut+1,16,8,paint.shade); box(at+1,hut+9,16,7,paint.wall); box(at+6,hut+9,5,7,'#74445a') }
    else if (seed<.62) { box(at,hut+3,20,12,ink); box(at+1,hut+4,18,10,'#ffdb8c'); box(at+7,hut+4,1,10,ink); box(at+13,hut+4,1,10,ink); box(at+1,hut+4,18,2,cream) }
    else { box(at,hut+7,24,6,'#74445a'); for (let i=0;i<6;i++) { disc(at+2+i*4,hut+5-i%2,2,i%3 ? '#4faf7c' : '#78c989'); if (i%2) box(at+2+i*4,hut+3,2,2,'#ff9d9d') } }
    const spare = px+8+Math.floor(noise(x,y,16)*(W-34)), low = py+top-22
    if (style<.33) { box(spare,low+4,16,10,ink); box(spare+1,low+5,14,8,'#4faf7c'); for (let i=0;i<4;i++) box(spare+2+i*4,low+6+i%2*3,2,2,i%2 ? '#ff9d9d' : '#ffd35a') }
    else if (style<.66) { box(spare,low+2,18,12,ink); box(spare+1,low+3,16,10,'#e79a80'); for (let i=0;i<4;i++) box(spare+3+i*4,low+3,2,10,cream); box(spare+4,low+5,10,5,'#c0746c') }
    else { box(spare,low+3,13,4,ink); box(spare+1,low+4,11,2,'#e79a80'); box(spare,low+10,13,4,ink); box(spare+1,low+11,11,2,'#e79a80') }
    if (!icons.has('laundry') && seed>.3 && (spare+18<px+W-31)) laundry.push({x:px+W-31,y:py+top-19})
    box(px+W-14,py+9,9,6,ink); box(px+W-13,py+10,7,4,'#a9b7cf'); for (let i=0;i<3;i++) box(px+W-12+i*2,py+11,1,2,'#5a6488')
  }
  const fy = py+top
  box(px+1,fy,W-2,front-1,paint.wall); box(px+W-5,fy,4,front-1,paint.shade)
  box(px,fy-1,W,2,ink); box(px+1,fy+1,W-2,2,paint.trim); box(px+1,py+H-4,W-2,3,paint.shade)
  for (let i=0;i<w*2;i++) if (noise(px+i,py,8)>.66) box(px+5+i*8,fy+5+noise(i,px)*(front-12),4,1,paint.shade)
  if (h<2) return
  for (let i=0;i<w;i++) for (let j=0;j<front/T;j++) {
    const n = noise(x+i,y+j,14), wx = px+i*T+4, wy = fy+j*T+5
    if (j===front/T-1 && i===Math.floor(seed*w)) {
      box(wx-2,wy-2,12,12,ink); box(wx-1,wy-1,10,11,'#257060'); box(wx,wy,3,4,'#ffcf73'); box(wx+5,wy,3,4,'#ffcf73'); box(wx+7,wy+6,1,1,cream)
    } else if (n>.14) {
      pane(b,wx,wy-(j ? 1 : 0),noise(x+i,y+j,15),paint.trim)
      if (j===0 && front>T && n>.72) {
        box(wx-3,wy+6,14,1,ink); for (let k=0;k<7;k++) box(wx-3+k*2,wy+7,1,4,ink)
        box(wx-3,wy+10,14,1,ink); box(wx-1,wy+4,3,2,'#4faf7c'); box(wx+6,wy+4,3,2,'#ff9d9d')
      }
    }
  }
  if (seed>.5) box(px+3,fy+3,1,front-4,ink)
}

function wall({box}:Brush,over:Brush,grid:string[],x:number,y:number) {
  const px = x*T, py = y*T, is = (i:number,j:number) => grid[y+j]?.[x+i]==='#'
  const cap = (b:Brush,cy:number) => {
    b.box(px,cy,T,lip,'#ffe9c2'); b.box(px,cy,T,1,cream); b.box(px,cy+lip-2,T,2,'#c99a80')
    if (!is(-1,0)) b.box(px,cy,1,lip,ink)
    if (!is(1,0)) b.box(px+15,cy,1,lip,ink)
    b.box(px+(x%3)*5,cy+1,1,lip-3,'#d8b48e')
    if (noise(x,y,30)>.62) {
      for (let i=0;i<5;i++) b.box(px+1+i*3,cy+i%2*2,3,4,i%2 ? '#4faf7c' : '#2f7d62')
    }
  }
  box(px,py,T,T,'#99505a')
  for (let j=0;j<4;j++) for (let i=-1;i<2;i++) {
    const l = Math.max(0,i*8+(j%2)*4), r = Math.min(T,i*8+(j%2)*4+7)
    if (r>l) box(px+l,py+j*4,r-l,3,noise(x*3+i,j,31)>.6 ? '#cf7a66' : '#bd6860')
  }
  if (!is(0,1)) {
    box(px,py+14,T,2,'#5f3550')
    const n = noise(x,y,32)
    if (n>.84) { box(px+3,py+3,10,9,cream); box(px+4,py+4,8,4,['#ff7847','#69e2b1','#8673c9'][x%3]); box(px+4,py+9,6,1,ink) }
    else if (n<.24) for (let i=0;i<6;i++) box(px+2+i*2,py,2,3+noise(x,i,33)*9,i%2 ? '#4faf7c' : '#2f7d62')
  }
  if (is(0,-1)) cap({box} as Brush,py-lip)
  else { box(px,py-lip-1,T,1,ink); over.box(px,py-lip-1,T,1,ink); cap({box} as Brush,py-lip); cap(over,py-lip) }
  if (!is(0,1) && (x%6===2 || !is(-1,0) || !is(1,0))) {
    box(px+4,py-lip,8,T+lip,ink); box(px+5,py-lip,6,T+lip-1,'#f8dfb4'); box(px+9,py-lip,2,T+lip-1,'#cda884')
    over.box(px+3,py-lip-2,10,lip,ink); over.box(px+4,py-lip-1,8,lip-2,cream); box(px+3,py-lip-2,10,lip,ink); box(px+4,py-lip-1,8,lip-2,cream)
  }
}

function lamp({box,disc}:Brush,x:number,y:number) {
  for (const [r,a] of [[30,'12'],[22,'16'],[13,'1c']] as const) disc(x,y+10,r,'#ffd35a'+a)
  box(x-1,y-24,2,26,ink); box(x-2,y,4,2,ink); box(x-4,y-28,8,5,ink); box(x-3,y-26,6,3,'#ffe48e')
}

/** Paints the whole district once. The view only copies the visible part each frame. */
export function paintStreet(order:Order):Street {
  const map:District = order.map, {grid} = map, width = grid[0].length*T, height = grid.length*T
  const make = () => Object.assign(document.createElement('canvas'),{width,height})
  const ground = make(), over = make(), b = brush(ground.getContext('2d')!), o = brush(over.getContext('2d')!)
  const steam:Point[] = [], laundry:Point[] = [], birds:Point[] = [], icons = new Set(map.signs.map(s => s.icon))
  const cell = (x:number,y:number) => grid[y]?.[x] ?? 'X', solid = (x:number,y:number) => 'X#'.includes(cell(x,y))
  grid.forEach((row,y) => [...row].forEach((tile,x) => {
    if (tile==='=') asphalt(b,grid,x,y)
    else if (tile!=='X') paving(b,x,y)
  }))
  // Zebra crossings mark each kerb where the rider can stop.
  for (const stop of map.stops) if (cell(stop.at.x,stop.at.y)==='=') {
    const vertical = cell(stop.at.x-1,stop.at.y)!=='=' && cell(stop.at.x+1,stop.at.y)!=='='
    for (let i=0;i<4;i++) if (vertical) b.box(stop.at.x*T+3,stop.at.y*T+i*4+1,10,2,'#f8dfb4'); else b.box(stop.at.x*T+i*4+1,stop.at.y*T+3,2,10,'#f8dfb4')
  }
  grid.forEach((row,y) => [...row].forEach((tile,x) => {
    if (solid(x,y)) return
    if (solid(x,y-1)) { b.box(x*T,y*T,T,5,'#2b235066'); b.box(x*T,y*T+5,T,2,'#2b235033') }
    if (solid(x-1,y)) b.box(x*T,y*T,3,T,'#2b235044')
    if (tile==='.' && noise(x,y,50)>.975) birds.push({x:x*T+4,y:y*T+10})
  }))
  b.c.fillStyle = '#4a3f8c2b'; b.c.fillRect(0,0,width,height)
  for (const lot of lots(grid).sort((a,z) => a.y-z.y)) house(b,lot,icons,laundry)
  b.c.fillStyle = '#3b2f7a1c'; b.c.fillRect(0,0,width,height)
  grid.forEach((row,y) => [...row].forEach((tile,x) => { if (tile==='#') wall(b,o,grid,x,y) }))
  const run = (x:number,y:number,dx:number,dy:number) => { let n = 0; while (grid[y+dy*n]?.[x+dx*n]==='X') n++; return n }
  const placed = [...map.signs].sort((a,z) => a.y-z.y).map(sign => {
    const near = map.stops.reduce((a,s) => Math.abs(s.at.x-sign.x)+Math.abs(s.at.y-sign.y) < Math.abs(a.at.x-sign.x)+Math.abs(a.at.y-sign.y) ? s : a)
    // Hang signs on the facade above, then the block below, then either side.
    const [dx,dy] = [[0,0],[0,-1],[0,1],[-1,0],[1,0],[0,-2],[0,2]].find(([i,j]) => cell(sign.x+i,sign.y+j)==='X') ?? [0,0]
    const x = sign.x+dx, y = sign.y+dy, up = run(x,y,0,-1), down = run(x,y,0,1), wide = run(x,y,-1,0)+run(x,y,1,0)-1
    const roomy = Math.max(up,down)>=3 && wide>=4, below = down>1 && up<3
    const base = below ? (y-up+1)*T+Math.min(66,(up+down-1)*T-4) : (y+1)*T
    return {sign,x,top:(y-up+1)*T,below:below && roomy,base:base-1,compact:!roomy,tea:/\btea\b/i.test(near.facts.beside)}
  })
  const lamps = new Set<string>()
  grid.forEach((row,y) => [...row].forEach((tile,x) => {
    if (tile==='.' && cell(x,y-1)==='X' && x%8===3 && placed.every(p => Math.abs(p.x-x)>3)) lamps.add(`${x},${y}`)
  }))
  for (const key of lamps) { const [x,y] = key.split(',').map(Number); lamp(b,x*T+8,y*T+2) }
  for (const {sign,x,base,compact,tea,below,top} of placed) {
    // A gate south of the path sits in its own railed court, so it does not look like a rooftop.
    if (below) {
      const left = x*T-36, wide = 88
      b.box(left,top,wide,base-top+4,ink); b.box(left+1,top,wide-2,base-top+3,'#5b4f78')
      for (let j=0;j<base-top+2;j+=8) for (let i=0;i<wide-2;i+=8) b.box(left+1+i,top+j,Math.min(7,wide-2-i),Math.min(7,base-top+2-j),noise(i,j,x)>.5 ? '#76678f' : '#6d5f86')
      for (const i of [3,wide-15]) { b.box(left+i,base-12,12,12,ink); b.box(left+i+1,base-6,10,5,'#b55a55'); b.disc(left+i+6,base-11,5,'#2f7d62'); b.disc(left+i+5,base-13,3,'#4faf7c') }
      for (let i=0;i<wide;i+=4) b.box(left+i,top,2,7,ink)
      b.box(left,top+1,wide,2,'#4fb796'); b.box(left,top+7,wide,1,'#2b235066')
    }
    const puff = landmark(b,{x:x*T+8,y:base,icon:sign.icon,label:sign.label,tea,compact})
    if (puff) steam.push(puff)
  }
  return {ground,over,steam,laundry,birds,width,height}
}
