import { Group, MeshBasicMaterial } from 'three'
import type { District } from '../shared'
import { Shapes, cream, ink, mint, orange, sun } from './shapes'

// Ground shadows are part of the miniature. No extra render pass per frame.
function shadows(root:Group, map:District) {
  const shade = new Shapes()
  const {grid} = map
  for (let z=1;z<grid.length-1;z++) for (let x=1;x<grid[z].length-1;x++) {
    if (!'.='.includes(grid[z][x])) continue
    for (const side of [-1,1]) {
      const a=grid[z][x+side], b=grid[z+side][x]
      if (a==='X' || a==='#') shade.box(ink,x+side*.397,.016,z,.206,.004,1)
      if (b==='X' || b==='#') {
        const depth=side===1 ? .207 : b==='X' ? .574 : .432
        shade.box(ink,x,.016,z+side*(.5-depth/2),1,.004,depth)
      }
    }
  }
  for (const sign of map.signs) {
    shade.box(ink, sign.x+(sign.icon==='fish' ? -.79 : .14),.017,sign.y+.153,1.726,.006,.934,0,-.125)
  }
  const material=new MeshBasicMaterial({color:0x21183e,transparent:true,opacity:.29,depthWrite:false})
  shade.mesh(root,0,0,0,0,material).renderOrder=-1
}

function station(s: Shapes) {
  for (const z of [10,18]) {
    for (const x of [9,19,30]) {
      const side = z===10 ? 1 : -1
      for (let i=-2;i<=2;i++) s.box(cream,x+i*.326,.009,z,.18,.008,2.43)
      s.box(ink,x+1.237,.64,z+side,.082,1.299,.088)
      s.box(ink,x+1.237,1.443,z+side,.216,.416,.246)
      s.box(orange,x+1.237,1.536,z+side,.134,.112,.251)
      s.box(mint,x+1.237,1.364,z+side,.132,.133,.251)
    }
    for (const x of [6,11,14,21,27,33]) {
      const border=z===10 ? z+1.319 : z-1.319
      s.box(ink,x,.86,border,.07,1.731,.07)
      s.box(ink,x,1.756,border,.702,.129,.161)
      s.box(cream,x,1.707,border,.616,.058,.169)
    }
  }
  for (const z of [11.333,16.667]) {
    for (let x=5;x<=35;x++) {
      if (x===24) continue
      s.box(sun,x,.009,z,1,.014,.216)
      for (const dx of [-.349,0,.349]) s.box(ink,x+dx,.016,z,.143,.011,.271,0,.69)
    }
  }
  for (let i=0;i<14;i++) s.box(0xa65549,24,.012,11.691+i*.36,.879,.01,.038)
}

function lights(s:Shapes) {
  for (const z of [9,13.52,18.74]) {
    for (let i=0;i<60;i++) {
      const x=8.138+i*.407, y=2.074+.15*Math.cos(i*.435)
      if (x<8 || x>32 || Math.abs(x-14)<.65 || Math.abs(x-26)<.65) continue
      s.box(ink,x,y,z,.425,.018,.021,0,0,-.145*Math.sin(i*.435))
      s.drum(ink,x,y-.052,z,.049,.092)
      s.drum([sun,0xffefae,0xff7367,cream][i%4],x,y-.128,z,.097,.118)
    }
  }
}

function planters(s:Shapes) {
  for (const z of [10.557,15.442]) {
    for (const x of [2.493,8.387,12.934,16.272,23.572,27.068,31.475,36.75]) {
      s.box(0x964537,x,.21,z,.788,.421,.366)
      s.box(0xe98a57,x,.385,z,.851,.12,.413)
      s.box(0x226052,x,.527,z,.772,.283,.33)
      for (let i=0;i<5;i++) {
        s.box(i%2 ? 0x2cb78b : 0x198169,x+(i-2)*.14,.665,z,.155,.396,.225,0,0,-(i-2)*.211)
        s.box(i%2 ? sun : orange,x+(i-2)*.128,.676,z+.141,.096,.098,.093)
      }
    }
  }
}

export function street(root:Group,map:District) {
  shadows(root,map)
  const s = new Shapes()
  if (map.id==='twin') planters(s)
  if (map.id==='bazaar') lights(s)
  if (map.id==='platform') station(s)
  s.mesh(root)
}
