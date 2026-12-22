import { Group, MeshBasicMaterial } from 'three'
import type { Point, Run } from '../shared'
import { Shapes, cream, ink, orange, mint } from './shapes'

// For narrow screens, turn the whole table instead of shrinking a long
// horizontal detour to a thin line. Measure the projected trail extents.
export function frameRoute(points:Point[], aspect:number, fov:number) {
  const xs = points.map(p => p.x), zs = points.map(p => p.y)
  const x=(Math.min(...xs)+Math.max(...xs))/2, z=(Math.min(...zs)+Math.max(...zs))/2
  const tangent=Math.tan(fov*Math.PI/360), pitch=Math.PI*.39
  let distance=Infinity, angle=0
  for (const yaw of [0,.41,-.41,.79,-.79,1.11,-1.11,Math.PI/2]) {
    let fit=0
    for (const p of points) {
      const dx=p.x-x, dz=p.y-z
      const side=dx*Math.cos(yaw)-dz*Math.sin(yaw)
      const front=dx*Math.sin(yaw)+dz*Math.cos(yaw)
      const width=(Math.abs(side)+1.75)/aspect
      const height=Math.abs(front)*Math.sin(pitch)+2.19
      fit=Math.max(fit, Math.max(width,height)/tangent+front*Math.cos(pitch)+.6)
    }
    // Prefer north-up if another orientation would only save a few pixels.
    if (fit < distance*.91) { angle=yaw; distance=fit }
  }
  const radius=distance*Math.cos(pitch)
  return { x,z, dx:Math.sin(angle)*radius, dz:Math.cos(angle)*radius, y:distance*Math.sin(pitch) }
}

export function replay(state: Run) {
  const root = new Group()
  const points = [...state.trail,...state.shortest,...state.scooterTrail]
  const material = new MeshBasicMaterial({vertexColors:true, depthTest:false,depthWrite:false,fog:false})
  function route(path: Point[], tint: number, width: number, offset:number, dotted=false) {
    const s = new Shapes()
    for (let i=1; i<path.length; i++) {
      const a = path[i-1], b = path[i]
      const dx = b.x-a.x, dz = b.y-a.y
      s.box(tint,(a.x+b.x)/2,.32,(a.y+b.y)/2,width,.024,
        Math.hypot(dx,dz)*(dotted ? .54 : 1)+.04,0,Math.atan2(dx,dz))
    }
    const mesh = s.mesh(root,offset,0,offset,0,material)
    mesh.renderOrder = dotted ? 1 : 2
    return (time:number) => mesh.geometry.setDrawRange(0,Math.ceil((path.length-1)*time)*36)
  }
  const draw = [
    route(state.shortest,cream,.202,-.164,true),
    route(state.scooterTrail,orange,.261,0),
    route(state.trail,mint,.257,.134),
  ]
  for (const [start,color] of [[state.trail[0],mint],[state.scooterTrail[0],orange]] as const) {
    const disc = new Shapes()
    disc.drum(ink,0,0,0,.862,.08)
    disc.drum(color,0,.073,0,.639,.074)
    disc.mesh(root,start.x,.36,start.y).renderOrder=3
  }
  let ratio=0, frame:ReturnType<typeof frameRoute>
  return {
    root,
    focus(aspect:number,fov:number) {
      if (!frame || ratio!==aspect) {
        frame=frameRoute(points,aspect,fov)
        ratio=aspect
      }
      return frame
    },
    advance(time:number) { for (const part of draw) part(time) },
  }
}
