import { PerspectiveCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { createEngine } from '../engine'
import { orders } from '../world/orders'
import { frameRoute } from './replay'

test('all route points stay in frame on portrait phones and wide result cards', () => {
  for (const order of orders) {
    const { state }=createEngine(order,'quick')
    const paths=[...state.shortest,...order.map.stops.map(stop=>stop.pickup)]
    for (const aspect of [390/844,390/506,360/320,1366/461,1920/1080]) {
      const camera=new PerspectiveCamera(44,aspect,.5,150)
      const focus=frameRoute(paths,aspect,camera.fov)
      camera.position.set(focus.x+focus.dx,focus.y,focus.z+focus.dz)
      camera.lookAt(focus.x,0,focus.z)
      camera.updateMatrixWorld()
      for (const p of paths) {
        const point=new Vector3(p.x,.32,p.y).project(camera)
        expect(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))).toBeLessThan(1)
      }
    }
  }
})
