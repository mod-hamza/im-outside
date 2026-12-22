import { cream, ink, textWidth, type Brush } from './pixels'

const yellow = '#ffd35a', orange = '#ff7847', steel = '#a9b7cf', dark = '#2b3355'
type Draw = (b:Brush,x:number,y:number) => void

// Every icon stands on (x, y) and is about 26 × 22 px. Silhouettes differ without colour.
const icons: Record<string, Draw> = {
  tank({box},x,y) {
    for (const i of [-9,-3,3,8]) box(x+i,y-9,2,9,ink)
    box(x-10,y-5,21,1,ink)
    box(x-12,y-27,25,19,ink); box(x-9,y-30,19,3,ink); box(x-3,y-32,7,2,ink)
    box(x-11,y-26,23,17,yellow); box(x-8,y-29,17,3,'#ffe48e')
    box(x-11,y-26,3,17,'#ffe48e'); box(x+7,y-26,5,17,'#d99a3c')
    for (const i of [-22,-17,-12]) box(x-11,y+i,23,1,'#d99a3c')
    box(x+13,y-28,1,28,cream); box(x+18,y-28,1,28,cream)
    for (let i=-26;i<0;i+=4) box(x+13,y+i,6,1,cream)
  },
  fish({box,disc},x,y) {
    box(x-20,y-25,41,25,ink); box(x-19,y-24,39,23,'#5f8fae')
    for (let i=-22;i<-1;i+=3) box(x-19,y+i,39,1,'#4a7394')
    box(x-20,y-27,41,3,'#33435f')
    disc(x-3,y-13,7,cream); disc(x+2,y-13,6,cream); box(x-13,y-15,5,4,cream)
    disc(x-3,y-13,6,orange); disc(x+2,y-13,5,orange); box(x-11,y-14,5,3,orange)
    for (let i=0;i<7;i++) { box(x+8+i,y-14-i,1,3+i*2,cream); if (i<6) box(x+8+i,y-13-i,1,1+i*2,orange) }
    box(x-8,y-15,3,3,cream); box(x-8,y-14,2,2,ink)
    for (const i of [-1,3]) box(x+i,y-16,1,6,'#c44e3a')
  },
  bread({box,disc},x,y) {
    disc(x-7,y-13,7,ink); disc(x+7,y-13,7,ink); disc(x,y-15,7,ink); box(x-12,y-13,25,13,ink)
    disc(x-7,y-13,6,'#d98a45'); disc(x+7,y-13,6,'#d98a45'); disc(x,y-15,6,'#eba45a')
    box(x-11,y-12,23,11,'#eba45a'); box(x-9,y-10,19,8,'#ffdf9e')
    for (const i of [-8,-1,6]) { box(x+i,y-18,2,4,'#ffdf9e'); box(x+i+2,y-19,2,2,'#ffdf9e') }
  },
  cross({box},x,y) {
    box(x-5,y-25,11,25,cream); box(x-12,y-18,25,11,cream)
    box(x-4,y-24,9,23,'#1f8a63'); box(x-11,y-17,23,9,'#1f8a63')
    box(x-2,y-22,5,19,'#69e2b1'); box(x-9,y-15,19,5,'#69e2b1')
  },
  bus({box,disc},x,y) {
    box(x-17,y-20,35,18,ink); box(x-16,y-19,33,14,'#4f8fd6'); box(x-16,y-19,33,2,'#8cc0f2')
    for (let i=0;i<4;i++) box(x-14+i*8,y-15,6,6,yellow)
    box(x-16,y-7,33,2,cream); disc(x-9,y-3,3,ink); disc(x+10,y-3,3,ink); box(x-9,y-3,1,1,cream); box(x+10,y-3,1,1,cream)
  },
  tree({box,disc},x,y) {
    box(x-3,y-14,7,14,ink); box(x-2,y-14,5,13,'#80533f')
    for (const [i,j,r] of [[-8,-18,8],[8,-18,8],[0,-26,9]]) disc(x+i,y+j,r+1,ink)
    for (const [i,j,r] of [[-8,-18,8],[8,-18,8],[0,-26,9]]) disc(x+i,y+j,r,'#2f7d62')
    disc(x-3,y-28,5,'#4faf7c'); disc(x-10,y-20,3,'#4faf7c'); disc(x+7,y-20,3,'#4faf7c')
  },
  palm({box,disc},x,y) {
    for (let i=0;i<22;i++) { const bend = Math.round(Math.sin(i/9)*3); box(x-3+bend,y-i-1,6,1,ink); box(x-2+bend,y-i-1,4,1,i%4 ? '#a8714e' : '#80533f') }
    for (const edge of [1,0]) for (const [dx,dy] of [[-1,-.35],[1,-.35],[-1,.25],[1,.25],[-.45,-.9],[.5,-.9]]) for (let i=0;i<16;i++) {
      const fx = x+2+dx*i, fy = y-24+dy*i+i*i/22, h = i>12 ? 2 : 4
      if (edge) box(fx-1,fy-1,4,h+2,ink); else box(fx,fy,2,h,i%3 ? '#4faf7c' : '#2f7d62')
    }
    disc(x+1,y-21,2,'#d99a3c'); disc(x+5,y-20,2,'#d99a3c')
  },
  clock({box,disc},x,y) {
    box(x-2,y-4,5,4,ink); disc(x,y-14,12,ink); disc(x,y-14,10,cream)
    for (const [i,j] of [[0,-9],[0,9],[-9,0],[9,0]]) box(x+i,y-14+j,1,1,ink)
    box(x,y-21,2,8,ink); box(x,y-14,6,2,orange)
  },
  bike({box,disc},x,y) {
    for (const i of [-10,10]) { disc(x+i,y-7,7,ink); disc(x+i,y-7,5,steel); box(x+i-5,y-7,11,1,ink); box(x+i,y-12,1,11,ink) }
    for (let i=0;i<8;i++) { box(x-10+i,y-7-i,2,2,orange); box(x+3+i,y-15+i,2,2,orange) }
    box(x-3,y-15,8,2,orange); box(x-6,y-18,7,2,ink); box(x+4,y-20,2,6,ink); box(x+4,y-20,6,2,ink)
  },
  laundry({box,disc},x,y) {
    box(x-12,y-26,25,26,ink); box(x-11,y-25,23,24,cream); box(x-11,y-25,23,5,steel)
    box(x-9,y-24,6,3,ink); box(x+6,y-24,2,2,orange); disc(x,y-10,8,ink); disc(x,y-10,6,'#6cb8d9')
    box(x-5,y-10,11,4,'#8673c9'); box(x-3,y-12,5,2,yellow); box(x+2,y-14,2,2,cream)
  },
  cart({box,disc},x,y) {
    box(x-15,y-16,31,11,ink); box(x-14,y-15,29,9,orange); box(x-14,y-12,29,2,cream)
    box(x-13,y-27,2,12,ink); box(x+12,y-27,2,12,ink)
    for (let i=0;i<8;i++) box(x-16+i*4,y-30+(i%2),4,6,i%2 ? cream : '#c8455b')
    box(x-7,y-20,14,4,steel); disc(x-8,y-4,4,ink); disc(x+9,y-4,4,ink); box(x-9,y-5,3,3,yellow); box(x+8,y-5,3,3,yellow)
  },
  bell({box,disc},x,y) {
    box(x-1,y-27,3,4,ink); disc(x,y-16,8,ink); box(x-9,y-16,19,10,ink); box(x-12,y-7,25,4,ink); disc(x,y-2,2,ink)
    disc(x,y-16,7,yellow); box(x-7,y-16,15,9,yellow); box(x-11,y-6,23,2,'#d99a3c'); box(x-4,y-20,2,11,cream)
  },
  suitcase({box},x,y) {
    box(x-5,y-25,11,6,ink); box(x-3,y-23,7,4,cream); box(x-15,y-20,31,20,ink); box(x-14,y-19,29,18,'#b55a55')
    box(x-9,y-19,3,18,yellow); box(x+7,y-19,3,18,yellow); box(x-2,y-13,5,4,cream)
    for (const i of [-15,13]) { box(x+i,y-20,3,3,cream); box(x+i,y-3,3,3,cream) }
  },
  fan({box,disc},x,y) {
    box(x-2,y-5,5,5,ink); box(x-7,y-2,15,2,ink); disc(x,y-15,11,ink); disc(x,y-15,9,'#425078')
    disc(x,y-20,3,steel); disc(x-5,y-12,3,steel); disc(x+5,y-12,3,steel); box(x-1,y-20,3,8,steel); disc(x,y-15,2,yellow)
  },
  news({box},x,y) {
    box(x-13,y-25,27,25,ink); box(x-12,y-24,25,23,cream); box(x-10,y-22,21,5,ink)
    for (let i=0;i<4;i++) box(x-8+i*5,y-21,3,3,cream)
    box(x-10,y-15,10,8,'#8673c9'); for (let i=0;i<4;i++) box(x+2,y-15+i*3,9,1,dark)
    box(x-10,y-5,21,1,dark); box(x-10,y-3,16,1,dark)
  },
  bridge({box},x,y) {
    box(x-20,y-3,41,3,ink)
    for (let i=-18;i<=18;i++) {
      const h = Math.round(16-i*i/25)
      box(x+i,y-h,1,5,ink); box(x+i,y-h+1,1,2,cream)
      if (i%6===0) box(x+i,y-h-7,1,8,ink)
      box(x+i,y-h-8,1,2,orange)
    }
    box(x-19,y-7,4,7,steel); box(x+16,y-7,4,7,steel)
  }
}
export const iconNames = Object.keys(icons).filter(name => name!=='palm')

function board({box,text}:Brush,label:string,x:number,y:number) {
  const w = textWidth(label)+8
  box(x-w/2,y,w,12,ink); box(x-w/2+1,y+1,w-2,10,cream); text(label,x,y+3,ink)
}

function shop({box}:Brush,x:number,y:number,stripe:string,tea:boolean) {
  box(x-20,y-27,41,27,ink); box(x-19,y-26,39,25,'#74445a'); box(x-19,y-16,39,6,'#ffc56e')
  for (let i=0;i<8;i++) {
    const color = i%2 ? cream : stripe
    box(x-22+i*5+(i>3 ? 1 : 0),y-29,6,10,color); box(x-21+i*5+(i>3 ? 1 : 0),y-19,4,2,color)
  }
  box(x-22,y-30,45,1,ink); box(x-20,y-10,41,3,'#f0b98a'); box(x-19,y-7,39,6,'#9b5a52')
  for (let i=-16;i<18;i+=8) box(x+i,y-6,1,5,'#74445a')
  if (tea) {
    box(x-13,y-16,8,6,steel); box(x-11,y-18,4,2,steel); box(x-5,y-15,3,2,steel); box(x-15,y-15,2,3,ink); box(x-12,y-15,2,3,cream)
    for (const i of [2,7,12]) { box(x+i,y-13,3,3,cream); box(x+i,y-13,3,1,'#a55c3a') }
  } else for (let i=-14;i<16;i+=7) box(x+i,y-13,4,3,i%2 ? yellow : cream)
}

function gate({box,text}:Brush,number:string,x:number,y:number) {
  box(x-15,y-33,31,33,ink); box(x-14,y-32,29,32,'#f8dfb4'); box(x-14,y-32,3,32,cream); box(x+12,y-32,3,32,'#cda884')
  box(x-10,y-29,21,29,ink); box(x-9,y-14,9,14,'#2f8a72'); box(x+1,y-14,9,14,'#257060')
  for (let i=-7;i<10;i+=3) box(x+i,y-13,1,12,i<0 ? '#4fb796' : '#2f8a72')
  box(x-1,y-8,1,3,yellow); box(x+1,y-8,1,3,yellow)
  box(x-16,y-35,33,4,ink); box(x-15,y-34,31,2,'#4fb796')
  box(x-9,y-30,19,16,cream); text(number,x,y-28,ink,2)
}

/** A station door. The icon hangs under its canopy, so both entrances match except for that sign. */
function entrance(b:Brush,label:string,x:number,y:number) {
  const {box} = b
  box(x-34,y-46,69,46,ink); box(x-33,y-45,67,44,'#6f86a8'); box(x-33,y-45,67,2,'#a9b7cf')
  box(x-18,y-34,37,34,ink); box(x-17,y-33,35,32,'#33406b'); box(x-17,y-5,35,4,'#ffcf73')
  for (const i of [-31,22]) { box(x+i,y-30,10,24,ink); box(x+i+1,y-29,8,22,'#ffcf73'); box(x+i+4,y-29,2,22,'#6f86a8'); box(x+i+1,y-20,8,1,'#6f86a8') }
  box(x-39,y-51,79,13,ink); box(x-38,y-50,77,11,'#d7dff0'); box(x-38,y-41,77,2,'#8fa3c7')
  for (const i of [-36,33]) { box(x+i,y-38,3,38,ink); box(x+i+1,y-38,1,37,'#d7dff0') }
  board(b,label,x,y-60)
}

type Spin = { x:number; y:number; icon:string }
/** Repaints only the moving part of a sign. Frames are chunky on purpose. */
export function spin({box,disc}:Brush,{x,y,icon}:Spin,ms:number) {
  const dot = (cx:number,cy:number,angle:number,from:number,to:number,color:string,size=1) => {
    for (let i=from;i<=to;i++) box(cx+Math.cos(angle)*i,cy+Math.sin(angle)*i,size,size,color)
  }
  if (icon==='bike') for (const i of [-10,10]) {
    disc(x+i,y-7,5,steel)
    for (let k=0;k<3;k++) dot(x+i,y-7,Math.floor(ms/110)*.35+k*Math.PI/3,-5,5,ink)
  } else if (icon==='fan') {
    disc(x,y-15,9,'#425078')
    for (let k=0;k<3;k++) { const a = Math.floor(ms/80)*.5+k*Math.PI*2/3; disc(Math.round(x+Math.cos(a)*5),Math.round(y-15+Math.sin(a)*5),3,steel) }
    disc(x,y-15,2,yellow)
  } else if (icon==='clock') {
    disc(x,y-14,7,cream); dot(x,y-14,Math.floor(ms/1000)*Math.PI/6-Math.PI/2,0,7,ink,2); dot(x,y-14,0,0,4,orange,2)
  } else if (icon==='laundry') {
    const a = Math.floor(ms/140)*.6
    disc(x,y-10,6,'#6cb8d9')
    for (const [k,color] of ['#8673c9',yellow,cream].entries()) box(x-1+Math.cos(a+k*2.1)*3,y-11+Math.sin(a+k*2.1)*3,4,3,color)
  } else if (icon==='bell') {
    const side = Math.floor(ms/260)%4
    if (side%2) for (const i of [0,1]) box(x+(side===1 ? -13-i*3 : 13+i*3),y-19+i,1,8-i*2,cream)
  }
}
export const moving = ['bike','fan','clock','laundry','bell']

export type Painted = { steam?:{ x:number; y:number }; sign?:Spin }
export type Place = { x:number; y:number; icon:string; label:string; tea:boolean; compact:boolean }
/** Paints one landmark standing on (x, y) and reports its kettle steam and moving sign. */
export function landmark(b:Brush,{x,y,icon,label,tea,compact}:Place):Painted {
  const draw = icons[icon==='tree' && /palm/i.test(label) ? 'palm' : icon], numbered = /\b(?:gate|exit|door)\s+(\w)\b/i.exec(label)
  const hang = (at:number) => { draw?.(b,x,at); return moving.includes(icon) ? {x,y:at,icon} : undefined }
  if (compact || (!draw && !numbered)) {
    b.box(x-2,y-10,4,10,ink); board(b,label,x,y-13)
    return {sign:hang(y-13),steam:icon==='cart' ? {x,y:y-33} : undefined}
  }
  if (/\bentrance\b/i.test(label)) {
    entrance(b,label,x,y)
    return {sign:hang(y-6)}
  }
  if (numbered) {
    gate(b,numbered[1],x-22,y)
    x += 18
  }
  const cart = /\bcart\b/i.test(label), market = icon==='cart' && !cart
  if (cart || ['tree','bus','bridge'].includes(icon)) {
    if (cart) icons.cart(b,x,y-12)
    const sign = icon==='cart' ? undefined : hang(y-(cart ? 42 : 12))
    board(b,label,x,y-12)
    const number = icon==='bridge' && /\d/.exec(label)
    if (number) { b.box(x-10,y-58,21,22,ink); b.box(x-9,y-57,19,20,'#ffd35a'); b.text(number[0],x,y-53,ink,2) }
    return {sign,steam:cart ? {x:x-4,y:y-32} : undefined}
  }
  shop(b,x,y,{bread:'#e8a04c',cross:'#2f9a78',clock:'#8673c9',bike:'#4f8fd6',laundry:'#6cb8d9',news:'#5a6488'}[icon] ?? '#d9574a',tea)
  const sign = market ? undefined : hang(y-(numbered ? 30 : 38))
  if (!numbered) board(b,label,x,y-39)
  return {sign,steam:tea ? {x:x-9,y:y-20} : undefined}
}
