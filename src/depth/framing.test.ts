import { describe, expect, test } from 'vitest'
import { orders } from '../world/orders'
import { clear } from '../engine/grid'
import { Framing, closeUp, distanceFor, project } from './framing'

const screens = { '390 × 844':390/844, '360 × 640':360/640, '640 × 360':640/360, laptop:1300/900 }
describe('rider framing', () => {
  test.each(Object.entries(screens))('keeps both people clear of the panels at %s', (_,aspect) => {
    for (const {map,start} of orders) {
      const {at} = map.stops.find(s => s.id===start)!
      map.grid.forEach((row,y) => [...row].forEach((tile,x) => {
        const gap = Math.hypot(at.x-x,at.y-y)
        if (!'.='.includes(tile) || gap>6 || !clear(map.grid,{x,y},at)) return
        for (let turn=0;turn<4;turn++) {
          const yaw = turn*Math.PI/2+.462, dx = Math.sin(yaw), dz = Math.cos(yaw), ox = at.x-x, oz = at.y-y
          const distance = distanceFor(ox,oz,dx,dz,aspect)
          for (const half of [-.5,.5]) {
            const p = project(ox*half,.3,oz*half,dx,dz,distance,aspect)
            expect(Math.abs(p.x)).toBeLessThanOrEqual(.85)
            expect(p.y).toBeLessThan(.75)
            expect(p.y).toBeGreaterThan(-.4)
          }
        }
      }))
    }
  })

  test('leaves the close view alone when both already fit', () => {
    expect(distanceFor(1,0,.45,.89,1.4)).toBe(closeUp(1.4))
  })

  test('eases in, keeps only the last sighting, then lets go', () => {
    const f = new Framing()
    expect(f.update(null,1000,false)).toBe(0)
    const first = f.update({x:4,z:1},1016,false)
    expect(first).toBeGreaterThan(0)
    expect(first).toBeLessThan(.1)
    for (let ms=1032;ms<1600;ms+=16) f.update({x:4,z:1},ms,false)
    expect(f.update({x:4,z:1},1600,false)).toBe(1)
    f.update(null,1616,false)
    expect([f.x,f.z]).toEqual([4,1])
    for (let ms=1632;ms<2200;ms+=16) f.update(null,ms,false)
    expect([f.x,f.z]).toEqual([0,0])
  })

  test('jumps straight there with reduced motion', () => {
    const f = new Framing()
    expect(f.update({x:4,z:1},10,true)).toBe(1)
    expect(f.update(null,20,true)).toBe(0)
  })
})
