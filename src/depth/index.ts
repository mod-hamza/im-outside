import {
  Color, Fog, Mesh, MeshBasicMaterial, PerspectiveCamera,
  Plane, Raycaster, RingGeometry, Scene, Sprite, Vector2, Vector3, WebGLRenderer, type Group,
} from 'three'
import type { Point, Run, View } from '../shared'
import { Resolution } from './resolution'
import { Compass } from './compass'
import { district } from './district'
import { Framing, back, closeUp, distanceFor, rise } from './framing'
import { customer, scooter } from './people'
import { replay } from './replay'
import { Shapes, cream, orange, sun, paint, tau } from './shapes'

export type DepthView = View & {
  orbit(delta:number): void
  direction(input:Point): Point
  listener(offset:Point): Point
  side(caption:string): string
}

const views = new WeakMap<HTMLCanvasElement, DepthView>()
const clamp = (v:number) => Math.max(0,Math.min(v,1))

function remove(group:Group) {
  group.removeFromParent()
  group.traverse(node => {
    if (node instanceof Mesh) {
      node.geometry.dispose()
      if (node.material !== paint) node.material.dispose()
    }
    if (node instanceof Sprite) {
      node.material.map?.dispose()
      node.material.dispose()
    }
  })
}

export function createDepth(canvas: HTMLCanvasElement): DepthView {
  const old = views.get(canvas)
  if (old) return old
  const renderer = new WebGLRenderer({canvas,antialias:false})
  const scene = new Scene(), compass = new Compass(), framing = new Framing()
  const horizon=new Color(), backdrop=new Color(0x18172e)
  const fog = new Fog(0xffffff,10,31)
  scene.fog=fog
  const camera = new PerspectiveCamera(44,1,.5,150)

  const player = customer(), rider = scooter()
  scene.add(player.root,rider.root)
  const marker = new Shapes()
  marker.cone(orange,0,0,0,.451,.54,Math.PI)
  marker.ball(orange,0,.228,0,.571)
  marker.drum(cream,0,.266,0,.22,.545,Math.PI/2)
  const pin = marker.mesh(scene)
  const ripples = [0,1,2].map(i => {
    const pulse = new Mesh(new RingGeometry(.957,1,42),new MeshBasicMaterial({
      color:i===1 ? cream : sun, transparent:true,depthWrite:false,depthTest:false,
    }))
    pulse.rotation.x = -Math.PI/2
    scene.add(pulse)
    return pulse
  })

  let town: ReturnType<typeof district> | undefined, run:Run | undefined
  let reveal: ReturnType<typeof replay> | undefined
  let hornX = 0, hornZ = 0
  let ended = 0, lastX = 0, lastZ = 0, horns = 0, heard = -Infinity, width = 0, height = 0
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const ray = new Raycaster(), screen = new Vector2(), plane = new Plane(new Vector3(0,1,0),0)
  const target = new Vector3()

  const resolution=new Resolution()
  let scale=1
  function resize(ms:number) {
    resolution.sample(ms)
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h || (w===width && h===height && scale===resolution.scale)) return
    scale=resolution.scale
    width=w
    height=h
    const ratio = Math.min(1.5,devicePixelRatio,960/w,720/h)*scale
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
  }

  function draw(s:Run, ms:number) {
    resize(ms)
    const map=s.order.map, {x,y:z} = s.player
    if (!town || run?.order.map !== map) {
      if (town) remove(town.root)
      town=district(map)
      scene.add(town.root)
      const night=map.id==='bazaar'
      horizon.setHex(night ? 0x633f8d : 0xffc397)
      fog.color.copy(horizon)
    }
    if (run!==s) {
      if (reveal) remove(reveal.root)
      reveal=undefined
      run=s
      ended=0
      framing.reset()
      horns=s.horns
      heard=-Infinity
      lastX=x
      lastZ=z
      player.root.rotation.y=0
    }
    const calm = still.matches || document.documentElement.dataset.motion==='reduce'
    const over=s.phase==='won' || s.phase==='lost'
    if (over) ended ||= ms
    const age = ms-ended
    if (over && !reveal && (calm || age>(s.phase==='won' ? 1000 : 500))) {
      reveal=replay(s)
      scene.add(reveal.root)
    }
    const yaw = compass.yaw
    const dx=Math.sin(yaw), dz=Math.cos(yaw)
    // Only a rider the engine already counts as seen can move the camera.
    const lean = framing.update(s.visible && !reveal ? {x:s.rider.x-x,z:s.rider.y-z} : null,ms,calm)
    scene.background=reveal ? backdrop : horizon
    if (reveal) {
      const focus=reveal.focus(camera.aspect,camera.fov)
      camera.position.set(focus.x+focus.dx,focus.y,focus.z+focus.dz)
      camera.lookAt(focus.x,0,focus.z)
      reveal.advance(calm ? 1 : clamp((age-(s.phase==='won' ? 1000 : 500))/1800))
      fog.near=focus.y*2
      fog.far=focus.y*3
    } else {
      const near = closeUp(camera.aspect)
      const distance = lean ? near+(distanceFor(framing.x,framing.z,dx,dz,camera.aspect)-near)*lean : near
      const cx = x+framing.x*lean/2, cz = z+framing.z*lean/2
      camera.position.set(cx+dx*distance*back,.867+distance*rise,cz+dz*distance*back)
      camera.lookAt(cx,.867,cz)
      fog.near=distance+1.3
      fog.far=distance+(map.id==='bazaar' ? 14 : 22)
    }

    // The low roofs behind the play area never cover the customer.
    town.skyline.visible=!reveal
    for (const {object,x:bx,z:bz,min,streetEdge} of town.folds) {
      const folded = (px:number,pz:number) => clamp(((bx-px)*dx+(bz-pz)*dz+.29)*1.55)*clamp(4.8-Math.abs((bx-px)*dz-(bz-pz)*dx))
      object.visible=!reveal || streetEdge
      const fold = reveal ? 1 : lean ? Math.max(folded(x,z),lean*folded(x+framing.x,z+framing.z)) : folded(x,z)
      object.scale.y=1-(1-min)*fold
    }
    for (const {site,badge,material,steam} of town.signs) {
      // A landmark fades when it stands in front of the customer, or of a rider in sight.
      const cover = (px:number,pz:number) => {
        const sx = site.position.x-px, sz = site.position.z-pz
        return [clamp((sx*dx+sz*dz+.4)*2)*clamp((1.23-Math.abs(sx*dz-sz*dx))*4),sx*dx+sz*dz]
      }
      const [own,front] = cover(x,z), other = lean ? lean*cover(x+framing.x,z+framing.z)[0] : 0
      const hide = Math.max(own,other)
      site.visible=!reveal
      material.uniforms.fade.value = 1-.84*hide
      badge.visible=!reveal && other<.5 && (own<.7 || front<.56)
      for (let i=0;i<steam.length;i++) {
        const {mesh,mist}=steam[i]
        const phase=((calm ? 0 : ms/1280)+i/3)%1
        mesh.position.set(.356+.053*Math.sin(phase*tau),1.081+.637*phase,.559)
        mist.opacity=reveal ? 0 : (1-phase)*.69*(1-hide)
      }
    }
    const moving = Math.hypot(x-lastX,z-lastZ)>.00001
    if (moving) player.root.rotation.y=Math.atan2(x-lastX,z-lastZ)
    lastX=x
    lastZ=z
    player.root.position.set(x,0,z)
    player.stride(s.walked,moving && !calm,calm ? 0 : ms,s.running)
    rider.root.visible=s.visible || over
    rider.root.position.set(s.rider.x,0,s.rider.y)
    rider.root.rotation.y={S:0,N:Math.PI,W:-Math.PI/2,E:Math.PI/2}[s.facing]
    rider.driver.position.y=s.target && !calm ? Math.sin(ms/52)*.031 : 0
    const pass=s.phase==='won' && !reveal && !calm ? clamp(age/475) : 0
    rider.bag.position.set(0,.921,-.529)
    if (pass) {
      const aim = rider.root.worldToLocal(target.set(x,1.165,z))
      rider.bag.position.lerp(aim,pass)
      rider.bag.position.y+=Math.sin(pass*Math.PI)*1.08
    }
    pin.visible=!reveal && !s.visible
    pin.position.set(map.pin.x,(map.id==='twin'?1.464:1.13)+(calm ? 0 : Math.sin(ms/358)*.073),map.pin.y)
    pin.rotation.y=yaw

    if (s.horns>horns) {
      heard=ms
      const {x:ax,y:az}=compass.listener({x:s.rider.x-x,y:s.rider.y-z})
      const nearby=Math.hypot(ax,az)<5
      hornX=!nearby && Math.abs(ax)>=Math.abs(az) ? Math.sign(ax) : 0
      hornZ=!nearby && !hornX ? Math.sign(az) : 0
    }
    horns=s.horns
    for (let i=0;i<ripples.length;i++) {
      const ring=ripples[i], progress=(ms-heard)/925
      ring.visible=progress<1 && !over
      if (!ring.visible) continue
      if (hornX || hornZ) {
        // Only a broad screen edge. A horn never pinpoints a hidden stop.
        const side={x:hornX,y:-hornZ}
        camera.updateMatrixWorld()
        ring.position.set(side.x,side.y,.875).unproject(camera)
        ring.quaternion.copy(camera.quaternion)
      } else {
        ring.position.set(x,.069,z)
        ring.rotation.set(-Math.PI/2,0,0)
      }
      ring.scale.setScalar(.588+(calm ? 0 : progress*1.41)+i*.296)
      ring.material.opacity=calm ? 1 : 1-progress
    }
    renderer.render(scene,camera)
  }

  function tile(clientX:number,clientY:number):Point {
    const bounds=canvas.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return { x:-1,y:-1 }
    const x=(clientX-bounds.left)*canvas.offsetWidth/bounds.width-canvas.clientLeft
    const y=(clientY-bounds.top)*canvas.offsetHeight/bounds.height-canvas.clientTop
    screen.set(2*x/canvas.clientWidth-1,1-2*y/canvas.clientHeight)
    ray.setFromCamera(screen,camera)
    if (town && run && !reveal) for (const {site,sign,material} of town.signs) {
      if (Math.hypot(run.player.x-sign.x,run.player.y-sign.y)>2 || material.uniforms.fade.value<.25) continue
      if (ray.intersectObject(site).length) return { x:sign.x,y:sign.y }
    }
    const point=ray.ray.intersectPlane(plane,target)
    return point ? { x:Math.round(point.x),y:Math.round(point.z) } : { x:-1,y:-1 }
  }

  const view:DepthView = {
    draw,tile,
    orbit: delta => { compass.orbit(delta); heard=-Infinity },
    direction: input => compass.direction(input),
    listener: offset => compass.listener(offset),
    side: caption => compass.side(caption),
  }
  views.set(canvas,view)
  return view
}
