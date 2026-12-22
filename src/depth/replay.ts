import { Group, MeshBasicMaterial } from 'three'
import type { Point, Run } from '../shared'
import { Shapes, cream, orange, mint } from './shapes'

// Lift the routes above all scenery after the run ends. The replay camera
// frames both detours, even when the user walked past a previous junction.
export function replay(state: Run) {
  const root = new Group()
  const points = [...state.trail,...state.shortest,...state.scooterTrail]
  const xs = points.map(p => p.x), zs = points.map(p => p.y)
  const left = Math.min(...xs), right = Math.max(...xs), near = Math.max(...zs), far = Math.min(...zs)
  const material = new MeshBasicMaterial({vertexColors:true, depthTest:false, fog:false})
  function route(path: Point[], tint: number, width: number, dotted=false) {
    const s = new Shapes()
    for (let i=1; i<path.length; i++) {
      const a = path[i-1], b = path[i]
      const dx = b.x-a.x, dz = b.y-a.y
      s.box(tint,(a.x+b.x)/2,.32,(a.y+b.y)/2,width,.024,
        Math.hypot(dx,dz)*(dotted ? .54 : 1)+.026,0,Math.atan2(dx,dz))
    }
    const mesh = s.mesh(root,0,0,0,0,material)
    mesh.renderOrder = dotted ? 1 : 2
    return (time:number) => mesh.geometry.setDrawRange(0,Math.ceil((path.length-1)*time)*36)
  }
  const draw = [
    route(state.shortest,cream,.17,true),
    route(state.scooterTrail,orange,.23),
    route(state.trail,mint,.229),
  ]
  return {
    root, x:(left+right)/2, z:(far+near)/2, width:right-left+5, height:near-far+5,
    advance(time:number) { for (const part of draw) part(time) },
  }
}
