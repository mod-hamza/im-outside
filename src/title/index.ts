import { brush, type Brush } from './pixels'
import { street } from './street'
import { people } from './people'

// The only one who can see both sides of the wall.
function pigeon({c,oval,line,box}:Brush, beat:number) {
  c.save()
  const left=beat<25
  const t=beat%25
  const ink='1b1635'
  c.translate(332,96)
  if (left) c.scale(-1,1)
  c.translate(0, -([1,3,4,3,1][t]??0))
  box(ink,-3,-2,2,2)
  box(ink,1,-2,2,2)
  oval(ink,0,-5,7,4)
  line(ink,2,-4,-6,-11,-4)
  const h=t>8&&t<17?-9:-10
  oval(ink,4,h,4)
  box(ink,7,h,3,2)
  box('ffb95a',8,h)
  oval('525179',4,h,3)
  box(ink,5,h-1,2,2)
  box('fff4bb',5,h-1)
  oval('8579a8',0,-5,5,3)
  oval('514572',-2,-6,4,2)
  line('528f99',1,2,h+3,5,h+3)
  box('ffd7ac',3,-6,2,2)
  c.restore()
}

export function createTitle(canvas:HTMLCanvasElement) {
  const backdrop = document.createElement('canvas')
  backdrop.width=canvas.width=480
  backdrop.height=canvas.height=270
  const scenery=brush(backdrop.getContext('2d')!)
  street(scenery)
  people(scenery)
  const paint=brush(canvas.getContext('2d')!)
  const {c,box,line,glow} = paint
  let last=-1
  return (ms:number,still:boolean) => {
    const frame=still ? 0 : 1+Math.floor(ms/100)%300
    if(frame===last)return
    last=frame
    const beat=still?12:frame%50
    c.drawImage(backdrop,0,0)
    pigeon(paint,beat)
    // The two halves answer each other without sound or dialogue.
    if (beat<20 || still) {
      line('fff293',2,254,124,256,118)
      if (beat>1||still) line('ffdc45',2,260,127,265,122)
      if (beat>3||still) line('fff293',2,264,131,269,130)
    }
    if ((beat>=25 && beat<45) || still) {
      line('fff293',2,383,157,379,154)
      if(beat>27||still) line('ffdc45',2,382,161,377,161)
    }
    if (beat===22 || beat===23) {
      for(const x of [242,253]) {
        box('ffab69',x-3,151,7,7)
        box('29182c',x-2,155,5)
      }
    }
    if (beat===46 || beat===47) {
      for(const x of [395,404]) {
        box('ffab69',x-3,150,7,7)
        box('29182c',x-2,154,5)
      }
    }
    if(still)return
    for(let i=0;i<13;i++) {
      const x=28+i*36+9*Math.sin((frame+i*31)*Math.PI/50)
      const y=166-(frame+i*37)%100
      const bright=Math.sin((i*11+frame)*Math.PI/15)
      if(bright>0 && (y<103 || x<185 || x>460)) {
        box('ffed9d',x,y)
        if(bright>.6) glow(x,y,5,'ffc62b73')
      }
    }
  }
}
