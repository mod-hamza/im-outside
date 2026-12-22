import type { District, Facing, Point, Run, View } from '../shared'
import { customer, flying, pin, rider } from './actors'
import { brush, cream, ink } from './pixels'
import { spin } from './landmarks'
import { lip, paintStreet, T, type Street } from './street'

const middle = (p:Point):Point => ({x:Math.round(p.x*T+T/2),y:Math.round(p.y*T+T/2+4)})
const clamp = (n:number,most:number) => most<0 ? Math.round(most/2) : Math.max(0,Math.min(most,Math.round(n)))

export function createView(canvas:HTMLCanvasElement):View {
  const c = canvas.getContext('2d')!, b = brush(c), {box,disc} = b
  const system = window.matchMedia('(prefers-reduced-motion: reduce)')
  const calm = () => system.matches || document.documentElement.dataset.motion==='reduce'
  let map:District|null = null, street:Street, run:Run|null = null, scale = 1
  const cam = {x:0,y:0}, last = {x:0,y:0}
  let facing:Facing = 'S', moved = -1e9, travelled = 0, horns = 0, heard = -1e9, ended = 0
  let from:'near'|'left'|'right'|'top'|'bottom' = 'near', faint = false

  // Match the CSS box when it has its own shape. Otherwise keep 20 × 16 tiles.
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    let width = 320, height = 256
    if (w && h && Math.abs(w/h-canvas.width/canvas.height)>.02) {
      if (w/h>1.25) { width = Math.min(480,Math.round(256*w/h)); height = Math.round(width*h/w) }
      else height = Math.min(480,Math.round(320*h/w))
    } else if (w && h) { width = canvas.width; height = canvas.height }
    if (canvas.width!==width || canvas.height!==height) { canvas.width = width; canvas.height = height }
  }
  canvas.width = 320; canvas.height = 256
  new ResizeObserver(fit).observe(canvas)

  function watch(next:Run,ms:number) {
    if (next!==run) {
      run = next; Object.assign(last,next.player); facing = 'S'; moved = -1e9; travelled = 0; horns = next.horns; heard = -1e9; ended = 0
      if (map!==next.order.map) { map = next.order.map; street = paintStreet(next.order) }
    }
    const dx = next.player.x-last.x, dy = next.player.y-last.y, far = Math.hypot(dx,dy)
    if (far>1e-4) {
      facing = Math.abs(dx)>Math.abs(dy) ? dx>0 ? 'E' : 'W' : dy>0 ? 'S' : 'N'
      moved = ms; travelled += far; Object.assign(last,next.player)
    }
    if (next.horns>horns) {
      // Same bands and sides as the caption, fixed when the horn sounds so walking cannot move it.
      const rx = next.rider.x-next.player.x, ry = next.rider.y-next.player.y, gap = Math.hypot(rx,ry)
      heard = ms; faint = gap>12
      from = gap<5 ? 'near' : Math.abs(rx)>=Math.abs(ry) ? rx>0 ? 'right' : 'left' : ry>0 ? 'bottom' : 'top'
    }
    horns = next.horns
    if (next.phase==='won' || next.phase==='lost') ended ||= ms
    else ended = 0
  }

  function path(points:Point[],color:string,width:number,dash:number[],part=1,shift=0) {
    if (points.length<2) return
    c.save(); c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'round'; c.setLineDash(dash); c.beginPath()
    points.slice(0,Math.max(2,Math.ceil(points.length*part))).forEach((p,i) => c[i ? 'lineTo' : 'moveTo'](p.x*T+8+shift,p.y*T+8+shift))
    c.stroke(); c.restore()
  }

  // After the handoff the camera pulls back to show the whole detour.
  function replay(s:Run,ms:number) {
    const part = calm() ? 1 : Math.min(1,(ms-ended-(s.phase==='won' ? 1100 : 500))/1800)
    const from = s.order.map.stops.find(stop => stop.id===s.order.start)!
    const points = [...s.trail,...s.scooterTrail,...s.shortest,s.order.spawn,from.at], xs = points.map(p => p.x*T+8), ys = points.map(p => p.y*T+8)
    const left = Math.min(...xs)-48, right = Math.max(...xs)+48, top = Math.min(...ys)-64, bottom = Math.max(...ys)+48
    scale = Math.min(1,canvas.width/(right-left),canvas.height/(bottom-top))
    const w = canvas.width/scale, h = canvas.height/scale
    cam.x = clamp((left+right-w)/2,street.width-w); cam.y = clamp((top+bottom-h)/2,street.height-h)
    box(0,0,canvas.width,canvas.height,ink)
    c.save(); c.scale(scale,scale); c.translate(-cam.x,-cam.y); c.imageSmoothingEnabled = true
    c.drawImage(street.ground,0,0); box(0,0,street.width,street.height,'#17203966')
    path(s.shortest,cream,4,[4,8],part)
    path(s.scooterTrail,ink,9,[],part,-3); path(s.scooterTrail,'#ff7847',5,[],part,-3)
    path(s.trail,ink,9,[],part,3); path(s.trail,'#69e2b1',5,[],part,3)
    const home = middle(from.at)
    c.imageSmoothingEnabled = false
    const p = middle(s.order.spawn), twice = (x:number,y:number,draw:() => void) => { c.save(); c.translate(x,y); c.scale(1.5,1.5); draw(); c.restore() }
    twice(home.x,home.y,() => rider(b,0,0,from.facing,false,0,false)); twice(p.x,p.y+4,() => customer(b,0,0,'S',0))
    c.restore()
  }

  function actor(at:Point,draw:() => void) {
    draw()
    // A wall one row in front covers the feet of anyone standing behind it.
    const row = Math.floor(at.y+.5)+1, x = Math.max(0,Math.round(at.x*T)-20), y = row*T-lip-2
    if (y>0 && y<street.height) c.drawImage(street.over,x,y,56,lip+2,x,y,56,lip+2)
  }

  function ripple(s:Run,ms:number) {
    const age = ms-heard
    if (age>900 || age<0) return
    const near = from==='near', me = middle(s.player), w = canvas.width, h = canvas.height
    const x = near ? me.x-cam.x : from==='left' ? 0 : from==='right' ? w : w/2
    const y = near ? me.y-cam.y-12 : from==='top' ? 0 : from==='bottom' ? h : h/2
    const still = calm()
    c.save(); c.lineWidth = faint ? 2 : 3
    for (let i=0;i<3;i++) {
      const r = (still ? 12+i*14 : age/9-i*16)+(near ? 6 : 20)
      if (r<=0) continue
      c.strokeStyle = i%2 ? cream : '#ffd35a'; c.globalAlpha = (still ? 1 : 1-age/900)*(faint ? .6 : 1)
      c.beginPath(); c.arc(x,y,r*(near ? .7 : 1.1),0,Math.PI*2); c.stroke()
    }
    c.restore()
  }

  return {
    draw(s,ms) {
      watch(s,ms)
      c.imageSmoothingEnabled = false
      const still = calm(), handoff = ended ? ms-ended : 0
      if (ended && (still || handoff>(s.phase==='won' ? 1100 : 500))) return replay(s,ms)
      scale = 1
      const me = middle(s.player), them = middle(s.rider), w = canvas.width, h = canvas.height
      cam.x = clamp(me.x-w/2,street.width-w); cam.y = clamp(me.y-10-h/2,street.height-h)
      if (cam.x<0 || cam.y<0) box(0,0,w,h,ink)
      c.save(); c.translate(-cam.x,-cam.y)
      const x = Math.max(0,cam.x), y = Math.max(0,cam.y), cw = Math.min(w,street.width-x), ch = Math.min(h,street.height-y)
      c.drawImage(street.ground,x,y,cw,ch,x,y,cw,ch)
      const seen = (p:Point) => p.x>cam.x-40 && p.x<cam.x+w+10 && p.y>cam.y-30 && p.y<cam.y+h+40
      for (const sign of street.signs) if (seen(sign)) spin(b,sign,still ? 0 : ms)
      for (const [i,p] of street.bulbs.entries()) if (seen(p)) {
        const on = still || (Math.floor(ms/420)+i)%5>0
        if (on) box(p.x-1,p.y-1,5,6,p.color+'44')
        box(p.x,p.y,3,4,on ? p.color : '#8a5a78')
      }
      for (const [i,p] of street.signals.entries()) if (seen(p)) {
        const go = !still && Math.floor(ms/900+i)%2
        box(p.x-1,p.y-1,5,14,ink); box(p.x,p.y,3,3,go ? '#5a3550' : '#ff6b5e'); box(p.x,p.y+4,3,3,go ? '#69e2b1' : '#2f5560')
      }
      for (const p of street.laundry) if (seen(p)) {
        box(p.x,p.y,27,1,cream)
        for (let i=0;i<4;i++) box(p.x+2+i*6,p.y+1,5,7+i%2*2+(still ? 0 : Math.round(Math.sin(ms/500+p.x+i))),['#ff9d9d','#fff2d8','#6cb8d9','#ffd35a'][i])
      }
      for (const [i,p] of street.birds.entries()) {
        const off = Math.hypot(p.x-me.x,p.y-me.y)
        if (!seen(p) || off<26) continue
        const peck = !still && Math.floor(ms/300+i*3)%7<2 ? 1 : 0
        box(p.x,p.y,5,3,'#5a6488'); box(p.x+4,p.y-2+peck*2,2,2,'#7d8cc4'); box(p.x+6,p.y-1+peck*2,1,1,'#ffd35a'); box(p.x+2,p.y+3,1,1,'#ff9d9d')
      }
      // The wrong pin lands on the wall. It never follows the rider.
      const spot = middle(street.pin)
      if (seen(spot)) pin(b,spot.x,spot.y-14-(still ? 0 : Math.round(Math.sin(ms/420)*2)))
      disc(me.x,me.y-6,13,'#fff2d816'); disc(me.x,me.y-6,9,'#fff2d81c')
      const moving = ms-moved<110, stride = still || !moving ? 0 : Math.floor(travelled*2.6)%4
      const cast:[Point,() => void][] = [[s.player,() => customer(b,me.x,me.y,facing,stride)]]
      if (s.visible || s.phase==='won') cast.push([s.rider,() => rider(b,them.x,them.y,s.facing,!!s.target && !still,still ? 0 : ms,s.phase==='won')])
      for (const [at,draw] of cast.sort((a,z) => a[0].y-z[0].y)) actor(at,draw)
      for (const p of street.steam) if (seen(p)) for (let i=0;i<4;i++) {
        const f = still ? i*6 : (ms/70+i*6)%24
        c.globalAlpha = .75*(1-f/24); disc(p.x+Math.round(Math.sin(f/4+i)*2),p.y-Math.round(f),f>12 ? 2 : 1,cream)
      }
      c.globalAlpha = 1
      if (s.phase==='won') {
        const t = Math.min(1,handoff/450)
        flying(b,them.x+(me.x-them.x)*t,them.y-14+(me.y-them.y)*t-Math.sin(t*Math.PI)*22)
        if (t===1) for (let i=0;i<10;i++) {
          const a = i*Math.PI/5, r = 14+(handoff-450)/22
          box(me.x+Math.cos(a)*r,me.y-12+Math.sin(a)*r*.8,3,3,['#ffd35a','#69e2b1','#ff7847'][i%3])
        }
      }
      c.restore()
      ripple(s,ms)
    },
    tile(clientX,clientY) {
      const r = canvas.getBoundingClientRect(), zoomX = r.width/(canvas.offsetWidth || r.width), zoomY = r.height/(canvas.offsetHeight || r.height)
      const x = ((clientX-r.left)/zoomX-canvas.clientLeft)/canvas.clientWidth*canvas.width
      const y = ((clientY-r.top)/zoomY-canvas.clientTop)/canvas.clientHeight*canvas.height
      return {x:Math.floor((cam.x+x/scale)/T),y:Math.floor((cam.y+y/scale)/T)}
    }
  }
}
