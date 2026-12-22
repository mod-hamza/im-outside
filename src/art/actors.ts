import type { Facing } from '../shared'
import { cream, ink, type Brush } from './pixels'

const skin = '#d9976f', orange = '#ff7847', yellow = '#ffd35a'
const colors = {k:ink,m:'#69e2b1',M:'#3fae8b',h:'#4a2c3a',s:skin,n:'#4b5596',w:cream,p:'#dff6ff',e:ink}
const front = ['....kkkkkk....','...kmmmmmmk...','..kmmMMMMmmk..','..kmMhhhhMmk..','..kmhhsshhmk..','..kmseSSesmk..'.replace(/S/g,'s'),
  '..kmssssssmk..','..kkmssssmkk..','.kmmkmmmmkmmk.','.kmmmwmmwmmmk.','.kmMmwmmwmMmk.','.ksMmmmmmmMsk.','..kkMMMMMMkk..','...knnnnnnk...']
const back = ['....kkkkkk....','...kmmmmmmk...','..kmmmmmmmmk..','..kmmmmmmmmk..','..kmMmmmmMmk..','..kmMmmmmMmk..',
  '..kmmMMMMmmk..','..kkmmmmmmkk..','.kmmkMMMMkmmk.','.kmmmmmmmmmmk.','.kmMmmmmmmMmk.','.ksMmmmmmmMsk.','..kkMMMMMMkk..','...knnnnnnk...']
const side = ['....kkkkkk....','...kmmmmmmk...','..kmmmmmMMk...','..kmmmmMhhk...','..kmmmMhssk...','..kmmmMsesk...',
  '..kmmmMsssk...','...kmmmsskk...','...kmmmmmmk...','..kmmmMmmmkkk.','..kmmmMmmmspk.','..kmmmMMMMspk.','...kkMMMMkkkk.','...knnnnnnk...']

/** Customer in a mint hoodie and oversized slippers. (x, y) is the point between the feet. */
export function customer({box,sprite}:Brush,x:number,y:number,facing:Facing,step:number) {
  const stride = [0,1,0,-1][step], bob = stride ? 1 : 0, sideways = facing==='E' || facing==='W'
  box(x-6,y-2,12,3,'#17203955')
  for (const foot of [-1,1]) {
    const lift = stride===foot ? 2 : 0, slide = sideways ? stride*foot*2 : 0, fx = x+(foot<0 ? -4 : 1)+slide
    box(fx,y-5-lift,3,3,'#4b5596')
    box(fx-1,y-3-lift,5,3,ink); box(fx-1,y-2-lift,5,2,'#ff9d9d'); box(fx+(sideways ? 1 : 0),y-2-lift,3,1,cream)
  }
  sprite(sideways ? side : facing==='N' ? back : front,x-7,y-18-bob,colors,facing==='W')
}

function bag({box}:Brush,x:number,y:number,w:number,h:number) {
  box(x,y,w,h,ink); box(x+1,y+1,w-2,h-2,orange); box(x+1,y+1,w-2,2,'#ffa06d')
  const third = Math.floor((w-2)/3)
  box(x+third,y+1,2,h-2,cream); box(x+w-third-2,y+1,2,h-2,cream)
}

/** Rider, scooter and the striped orange bag. (x, y) is the ground between the wheels. */
export function rider(b:Brush,x:number,y:number,facing:Facing,moving:boolean,ms:number,delivered:boolean) {
  const {c,box,disc} = b, bob = moving ? Math.floor(ms/90)%2 : Math.floor(ms/500)%2, blink = moving && Math.floor(ms/160)%2
  if (facing==='N' || facing==='S') {
    const south = facing==='S', t = y-bob
    box(x-7,y-2,14,3,'#17203955'); box(x-2,y-6,5,7,ink)
    if (south) {
      if (!delivered) bag(b,x-10,t-28,21,17)
      box(x-7,t-16,15,10,ink); box(x-6,t-15,13,8,'#4b5596'); box(x-10,t-13,21,2,ink); box(x-10,t-13,3,3,skin); box(x+8,t-13,3,3,skin)
      box(x-4,t-12,9,9,ink); box(x-3,t-11,7,7,cream); box(x-1,t-10,3,3,yellow)
      disc(x,t-20,6,ink); box(x-4,t-20,9,5,skin); box(x-5,t-24,11,3,'#33406b'); box(x-3,t-19,2,2,ink); box(x+2,t-19,2,2,ink); box(x-1,t-16,3,1,'#7c4a3c')
    } else {
      disc(x,t-25,6,ink); disc(x,t-25,4,'#33406b'); box(x-3,t-28,3,1,'#7d8cc4')
      box(x-10,t-14,21,2,ink); box(x-7,t-16,15,11,ink); box(x-6,t-15,13,9,'#4b5596')
      if (!delivered) bag(b,x-9,t-23,19,17)
      box(x-3,t-6,7,3,'#e04b4b')
    }
    if (blink) box(x+(south ? -12 : 10),t-11,3,3,yellow)
    return
  }
  c.save(); c.translate(x,0); if (facing==='W') c.scale(-1,1)
  const t = y-bob
  box(-13,y-2,27,3,'#17203955')
  disc(-9,y-4,4,ink); disc(-9,y-4,1,cream); disc(10,y-4,4,ink); disc(10,y-4,1,cream)
  box(-13,t-12,14,6,ink); box(-12,t-11,13,4,cream); box(-3,t-7,12,3,ink); box(6,t-17,3,13,ink); box(7,t-13,3,8,cream); box(5,t-18,6,2,ink); box(10,t-14,2,3,yellow)
  if (!delivered) bag(b,-17,t-28,16,16)
  box(-4,t-19,9,9,ink); box(-3,t-18,7,8,'#4b5596'); box(1,t-16,7,2,'#4b5596'); box(7,t-17,2,2,skin); box(-1,t-11,7,3,'#4b5596'); box(3,t-9,3,4,'#4b5596')
  disc(1,t-23,5,ink); box(1,t-23,5,4,skin); box(4,t-23,1,2,ink); box(-2,t-27,8,3,'#33406b'); box(-2,t-27,3,1,'#7d8cc4')
  if (blink) { box(-14,t-10,3,3,yellow); box(9,t-10,3,3,yellow) }
  if (moving) for (let i=0;i<3;i++) { const f = (ms/45+i*7)%20; box(-16-f,y-2-f/3,3-f/9,2,'#c8b4c888') }
  c.restore()
}

export function pin({box,disc}:Brush,x:number,y:number) {
  disc(x,y-15,8,ink); for (let i=0;i<8;i++) box(x-6+i*.8,y-9+i,13-i*1.6,1,ink)
  disc(x,y-15,6,orange); for (let i=0;i<6;i++) box(x-4+i*.7,y-9+i,9-i*1.4,1,orange)
  box(x-4,y-19,2,3,'#ffb58f'); disc(x,y-15,2,ink); box(x,y-13,1,3,ink)
}

export function flying(b:Brush,x:number,y:number) { bag(b,x-7,y-14,15,14) }
