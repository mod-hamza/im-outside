import type { District } from '../shared'

// Miniatures of the street's own 3D landmarks for the Guide buttons. They use the same shapes, colours, light
// and camera angle as src/depth, projected once onto a 2D canvas, so opening the sheet needs no WebGL or download.
type V = [x:number, y:number, z:number]
type Face = { points:V[]; color:number }
const W = 96, H = 80, scale = 2, fine = 2, tau = Math.PI*2, front = Math.PI/2
const ink = 0x252549, cream = 0xffedc2, orange = 0xff683d, sun = 0xffbe28, mint = 0x56eab0
const red = 0xdc3a3b, jade = 0x158166, sky = 0x58d9ff

// Same Euler order as Three.js: x, then y, then z, applied to a scaled shape.
function place([x,y,z]:V, at:V, [w,h,d]:V, [rx,ry,rz]:V):V {
  x *= w; y *= h; z *= d
  ;[x,y] = [x*Math.cos(rz)-y*Math.sin(rz),x*Math.sin(rz)+y*Math.cos(rz)]
  ;[x,z] = [x*Math.cos(ry)+z*Math.sin(ry),z*Math.cos(ry)-x*Math.sin(ry)]
  ;[y,z] = [y*Math.cos(rx)-z*Math.sin(rx),y*Math.sin(rx)+z*Math.cos(rx)]
  return [x+at[0],y+at[1],z+at[2]]
}

class Model {
  faces:Face[] = []
  shift:V = [0,0,0]
  private add(shape:V[][], color:number, at:V, size:V, turn:V) {
    for (const face of shape) this.faces.push({points:face.map(p => place(p,at.map((v,i) => v+this.shift[i]) as V,size,turn)),color})
  }
  box(c:number, x:number,y:number,z:number, w:number,h:number,d:number, rx=0,ry=0,rz=0) {
    const q = (a:V,b:V,e:V,f:V) => [a,b,e,f], s = .5
    this.add([q([-s,-s,s],[s,-s,s],[s,s,s],[-s,s,s]), q([s,-s,-s],[-s,-s,-s],[-s,s,-s],[s,s,-s]),
      q([-s,s,s],[s,s,s],[s,s,-s],[-s,s,-s]), q([-s,-s,-s],[s,-s,-s],[s,-s,s],[-s,-s,s]),
      q([s,-s,s],[s,-s,-s],[s,s,-s],[s,s,s]), q([-s,-s,-s],[-s,-s,s],[-s,s,s],[-s,s,-s])],c,[x,y,z],[w,h,d],[rx,ry,rz])
  }
  drum(c:number, x:number,y:number,z:number, diameter:number,h:number, rx=0,rz=0) {
    const n = 20, at = (i:number,y:number):V => [Math.sin(i*tau/n)/2,y,Math.cos(i*tau/n)/2], ring = [...Array(n).keys()]
    this.add([...ring.map(i => [at(i,-.5),at(i+1,-.5),at(i+1,.5),at(i,.5)]),ring.map(i => at(i,.5)),ring.map(i => at(-i,-.5))],
      c,[x,y,z],[diameter,h,diameter],[rx,0,rz])
  }
  ball(c:number, x:number,y:number,z:number, w:number,h=w,d=w, rz=0) {
    const n = 14, m = 8, faces:V[][] = []
    const at = (i:number,j:number):V => { const r = Math.sin(j*Math.PI/m)/2; return [Math.sin(i*tau/n)*r,-Math.cos(j*Math.PI/m)/2,Math.cos(i*tau/n)*r] }
    for (let j=0;j<m;j++) for (let i=0;i<n;i++) faces.push([at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)])
    this.add(faces,c,[x,y,z],[w,h,d],[0,0,rz])
  }
  cone(c:number, x:number,y:number,z:number, w:number,h:number, d:number, rz=0) {
    const n = 12, at = (i:number):V => [Math.sin(i*tau/n)/2,-.5,Math.cos(i*tau/n)/2], ring = [...Array(n).keys()]
    this.add([...ring.map(i => [at(i),at(i+1),[0,.5,0] as V]),ring.map(i => at(-i))],c,[x,y,z],[w,h,d],[0,0,rz])
  }
  ring(c:number, x:number,y:number,z:number, diameter:number) {
    const n = 20, r = diameter*.445
    for (let i=0;i<n;i++) {
      const a = i*tau/n
      this.box(c,x+Math.cos(a)*r,y+Math.sin(a)*r,z,diameter*.11,r*tau/n*1.12,diameter*.11,0,0,a)
    }
  }
}

function stall(s:Model, color:number) {
  for (const side of [-1,1]) s.box(ink,.785*side,.713,0,.084,1.432,.091)
  s.box(color,0,.347,0,1.59,.691,.69)
  s.box(cream,0,.69,0,1.728,.079,.792)
  for (let i=-3;i<=3;i++) {
    s.drum(i%2 ? sun : red,i*.162,.798,.201,.127,.135)
    const cloth = i%2 ? color : cream
    s.box(cloth,i*.274,1.397,0,.275,.105,1.052,.129)
    s.box(cloth,i*.274,1.262,.491,.273,.205,.062)
  }
}
function arch(s:Model, color:number) {
  for (const side of [-1,1]) s.box(color,side*.954,.78,-.211,.185,1.568,.194)
  s.box(color,0,1.576,-.211,2.149,.257,.201)
  s.box(cream,0,1.734,-.211,2.258,.075,.277)
}
function cart(s:Model) {
  stall(s,red)
  for (const x of [-.651,.651]) { s.ring(ink,x,.257,.38,.495); s.drum(cream,x,.257,.38,.12,.08,front) }
}

const models:Record<string,(s:Model) => void> = {
  tank(s) {
    stall(s,jade)
    s.drum(0xf39923,0,1.583,0,.99,.111)
    s.drum(sun,0,1.971,0,.934,.7)
    s.drum(cream,0,2.106,0,.95,.089)
    s.drum(0xffdd57,0,2.399,0,.996,.12)
    s.drum(ink,0,2.5,0,.366,.092)
    for (const x of [.4,.7]) s.box(ink,x,1.9,.48,.055,1.5,.061)
    for (let i=0;i<6;i++) s.box(ink,.55,1.31+.236*i,.48,.3,.05,.05)
  },
  fish(s) {
    stall(s,jade)
    s.box(ink,0,2.048,-.05,1.62,.86,.1)
    s.box(0x3877af,0,2.048,.02,1.5,.74,.12)
    for (let i=-2;i<=2;i++) s.box(0x285f94,0,2.048+i*.145,.09,1.46,.03,.02)
    s.cone(orange,.45,2.054,.14,.5,.42,.08,front)
    s.ball(orange,-.08,2.054,.15,.9,.52,.1)
    s.box(cream,.04,2.054,.21,.05,.32,.02)
    s.ball(cream,-.32,2.1,.21,.16,.16,.04)
    s.ball(ink,-.33,2.1,.24,.08,.08,.04)
  },
  bread(s) {
    stall(s,red)
    s.ball(0xe67920,0,1.816,0,1.5,.62,.56,.229)
    for (const dx of [-.38,0,.38]) s.box(cream,dx,1.9+dx*.232,.25,.1,.36,.07,0,0,-.428)
  },
  cross(s) {
    s.box(cream,0,.987,0,1.34,1.976,.427)
    s.box(jade,0,1.35,.225,1.06,.36,.05)
    s.box(jade,0,1.35,.225,.36,1.064,.052)
  },
  bus(s) {
    s.box(ink,0,.7,0,.1,1.4,.1)
    s.box(ink,0,1.5,0,1.42,.98,.14)
    s.box(0x1879bd,0,1.5,.05,1.32,.88,.12)
    s.box(cream,0,1.53,.13,1.02,.52,.06)
    for (const x of [-.34,0,.34]) s.box(ink,x,1.6,.17,.26,.22,.03)
    for (const x of [-.31,.31]) s.drum(ink,x,1.25,.17,.2,.06,front)
  },
  tree(s) {
    s.drum(0x994831,0,.951,0,.231,1.899)
    for (const x of [-.134,.134]) s.ball(0x8b4932,x,1.62,.1,.244)
    for (let i=0;i<8;i++) {
      const yaw = i*tau/8
      s.box(i%2 ? mint : jade,Math.sin(yaw)*.456,1.82,Math.cos(yaw)*.456,.316,.104,1.079,.184*Math.cos(yaw),yaw)
    }
  },
  clock(s) {
    cart(s)
    s.drum(ink,0,1.951,0,1,.2,front)
    s.drum(cream,0,1.951,.06,.84,.2,front)
    for (let i=0;i<4;i++) s.box(ink,Math.sin(i*front)*.33,1.951+Math.cos(i*front)*.33,.17,.06,.06,.02)
    s.box(ink,0,2.08,.18,.07,.3,.02)
    s.box(orange,.1,1.951,.19,.26,.08,.02)
  },
  cart(s) {
    cart(s)
    s.drum(ink,.326,.986,0,.446,.306)
    s.drum(cream,.326,1.102,0,.504,.075)
  },
  bike(s) {
    s.box(jade,0,.3,-.05,1.5,.42,.36)
    for (const x of [-.52,.52]) {
      s.ring(ink,x,1,0,.96)
      for (let i=0;i<3;i++) s.box(cream,x,1,0,.8,.035,.03,0,0,i*tau/6)
      s.drum(orange,x,1,0,.16,.1,front)
    }
    for (const [x,y,long,turn] of [[-.27,1.27,.74,-.8],[.02,1.5,.62,1.5],[.41,1.35,.78,.28],[.14,1.27,.7,-.62],[-.24,1.02,.56,1.5]] as const) s.box(orange,x,y,.07,.09,long,.08,0,0,turn)
    s.box(ink,-.3,1.68,.07,.4,.1,.2)
    s.box(ink,.3,1.8,.07,.4,.09,.1)
  },
  laundry(s) {
    s.box(cream,0,.942,0,1.384,1.872,.643)
    s.drum(ink,0,.85,.33,1.08,.06,front)
    s.drum(sky,0,.85,.36,.84,.06,front)
    s.box(0xffffff,-.14,1,.4,.24,.1,.02,0,0,.6)
    s.box(ink,-.35,1.66,.33,.4,.13,.03)
    s.box(red,.438,1.662,.33,.236,.129,.04)
  },
  bell(s) {
    arch(s,0x467bc3)
    s.drum(ink,0,1.42,0,.11,.2)
    s.ball(ink,0,.36,0,.24)
    s.drum(0xf88026,0,.5,0,1,.12)
    s.drum(sun,0,.64,0,.82,.18)
    s.drum(sun,0,.9,0,.66,.42)
    s.ball(sun,0,1.1,0,.66,.56)
  },
  fan(s) {
    arch(s,0x467bc3)
    s.ring(ink,0,.85,0,1.3)
    for (let i=0;i<3;i++) s.ball(sky,.32*Math.cos(tau*i/3+.5),.85+.32*Math.sin(tau*i/3+.5),0,.54,.28,.2,tau*i/3+.5)
    s.drum(ink,0,.85,.1,.24,.2,front)
  },
  suitcase(s) {
    for (const side of [-1,1]) s.box(ink,.25*side,1.46,0,.1,.34,.14)
    s.box(ink,0,1.62,0,.6,.11,.16)
    s.box(0xc9402f,0,.842,0,1.62,1.02,.56)
    s.box(0x7d2b2c,0,.95,.29,1.6,.07,.02)
    for (const side of [-1,1]) {
      for (const y of [.42,1.26]) s.box(cream,.7*side,y,.29,.24,.2,.04)
      s.box(sun,.38*side,.95,.31,.17,.24,.04)
    }
  },
  news(s) {
    stall(s,0x456e97)
    for (const x of [-.5,0,.5]) {
      s.box(cream,x,.5,.42,.42,.66,.05)
      for (let i=0;i<4;i++) s.box(ink,x,.3+i*.12,.455,.32,i===3 ? .1 : .045,.02)
    }
  },
  bridge(s) {
    // The footbridge itself: planks climbing between two orange rails.
    for (let i=0;i<9;i++) {
      const x = (i-4)*.26, y = .95-x*x*.42
      s.box(i%2 ? 0xc98a5c : cream,x,y,0,.25,.1,.8)
      s.box(ink,x,y-.12,0,.26,.12,.7)
      for (const z of [-.42,.42]) { s.box(orange,x,y+.52,z,.29,.1,.09,0,0,-x*.75); if (i%2===0) s.box(orange,x,y+.25,z,.08,.5,.08) }
    }
    for (const side of [-1,1]) s.box(0x467bc3,1.15*side,.22,0,.2,.5,.86)
  }
}

const yaw = .462, pitch = .46
function view([x,y,z]:V):V {
  const a = x*Math.cos(yaw)-z*Math.sin(yaw), b = x*Math.sin(yaw)+z*Math.cos(yaw)
  return [a,y*Math.cos(pitch)-b*Math.sin(pitch),y*Math.sin(pitch)+b*Math.cos(pitch)]
}
function lit(color:number, [nx,ny,nz]:V) {
  const key = Math.max(0,-.59*nx+.76*ny+.27*nz)
  const [r,g,b] = [.74+key*.44,.75+key*.34,.88+key*.12].map((light,i) => Math.min(255,Math.round((color>>(16-8*i)&255)*light+5)))
  return (0xff000000|b<<16|g<<8|r)>>>0
}

/** A small picture of the landmark beside one stop, for the button that sends the rider there. Decorative: keep the button's own label. */
export function badge(map:District, stopId:string):HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = W*scale; canvas.height = H*scale
  canvas.style.cssText = `width:${W}px;height:${H}px`
  canvas.className = 'badge'
  canvas.setAttribute('aria-hidden','true')
  const stop = map.stops.find(s => s.id===stopId), c = canvas.getContext('2d')
  if (!stop || !c || !map.signs.length) return canvas
  const gap = (s:{ x:number; y:number }) => Math.abs(s.x-stop.at.x)+Math.abs(s.y-stop.at.y)
  const sign = map.signs.reduce((a,s) => gap(s)<gap(a) ? s : a)
  const night = ['bazaar','gen-paper','gen-silk','gen-switch'].includes(map.id)
  const w = canvas.width, h = canvas.height

  // A patch of pavement under the district's own sky.
  c.beginPath(); c.roundRect(0,0,w,h,18); c.clip()
  c.fillStyle = night ? '#7a53a6' : '#ffc397'; c.fillRect(0,0,w,h)
  c.fillStyle = night ? '#c389a2' : '#f1a877'; c.fillRect(0,h*.68,w,h)
  c.fillStyle = night ? '#ad7492' : '#dd9468'; c.fillRect(0,h*.68,w,4)

  const model = new Model()
  ;(models[sign.icon] ?? models.cart)(model)
  // Two bus stops can share one sheet. The palm that grows beside one of them tells them apart.
  if (sign.icon!=='tree' && map.signs.some(s => s.icon==='tree' && gap(s)<=6)) { model.shift = [1.15,0,-.5]; models.tree(model) }
  const faces = model.faces.map(({points,color}) => {
    const seen = points.map(view), [a,b,d] = seen
    const u = b.map((v,i) => v-a[i]), v = d.map((n,i) => n-a[i])
    const n = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], long = Math.hypot(...n)
    return {seen,color,normal:n.map(k => k/(long || 1)) as V}
  }).filter(f => f.normal[2]>0)

  const xs = faces.flatMap(f => f.seen.map(p => p[0])), ys = faces.flatMap(f => f.seen.map(p => p[1]))
  const left = Math.min(...xs), right = Math.max(...xs), low = Math.min(...ys), high = Math.max(...ys)
  const size = Math.min((w-28)/(right-left),(h-24)/(high-low)), ox = w/2-(left+right)/2*size, oy = h-11+low*size
  c.fillStyle = '#25254940'; c.beginPath(); c.ellipse(w/2+4,h-15,(right-left)*size*.5,10,0,0,tau); c.fill()

  // A real depth buffer at double size, so small details never sink behind the face they sit on.
  const bw = w*fine, bh = h*fine, shape = document.createElement('canvas'), line = document.createElement('canvas')
  shape.width = line.width = bw; shape.height = line.height = bh
  const sc = shape.getContext('2d')!, lc = line.getContext('2d')!, image = sc.createImageData(bw,bh)
  const pixels = new Uint32Array(image.data.buffer), near = new Float32Array(bw*bh).fill(-Infinity)
  for (const {seen,color,normal} of faces) {
    const tint = lit(color,normal), p = seen.map(([x,y,z]):V => [(ox+x*size)*fine,(oy-y*size)*fine,z])
    for (let k=1;k<p.length-1;k++) {
      const [a,b,d] = [p[0],p[k],p[k+1]], area = (b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])
      if (!area) continue
      const x1 = Math.min(bw-1,Math.ceil(Math.max(a[0],b[0],d[0]))), y1 = Math.min(bh-1,Math.ceil(Math.max(a[1],b[1],d[1])))
      for (let y=Math.max(0,Math.floor(Math.min(a[1],b[1],d[1])));y<=y1;y++) for (let x=Math.max(0,Math.floor(Math.min(a[0],b[0],d[0])));x<=x1;x++) {
        const i = ((x-a[0])*(d[1]-a[1])-(y-a[1])*(d[0]-a[0]))/area, j = ((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/area
        if (i<-.002 || j<-.002 || i+j>1.002) continue
        const z = a[2]+i*(b[2]-a[2])+j*(d[2]-a[2]), at = y*bw+x
        if (z>near[at]) { near[at] = z; pixels[at] = tint }
      }
    }
  }
  sc.putImageData(image,0,0)
  lc.drawImage(shape,0,0); lc.globalCompositeOperation = 'source-in'; lc.fillStyle = '#252549'; lc.fillRect(0,0,bw,bh)
  c.imageSmoothingQuality = 'high'
  for (let i=0;i<12;i++) c.drawImage(line,Math.cos(i*tau/12)*3,Math.sin(i*tau/12)*3,w,h)
  c.drawImage(shape,0,0,w,h)
  return canvas
}
