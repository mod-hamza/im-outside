// The camera angle never changes. When the rider comes into sight, it slides and pulls back just enough to hold both people.
export const back = .828, rise = .561
const spread = Math.tan(22*Math.PI/180)
// The part of the screen that no panel covers, in −1…1 units.
const side = .8, top = .72, bottom = -.36

/** Where a point sits on screen, given its offset from the point the camera looks at. */
export function project(x:number, y:number, z:number, dx:number, dz:number, distance:number, aspect:number) {
  const near = x*dx+z*dz, depth = distance-near*back-y*rise
  return { x:(x*dz-z*dx)/(depth*spread*aspect), y:(y*back-near*rise)/(depth*spread) }
}

export const closeUp = (aspect:number) => 8.45/Math.min(1,Math.max(.72,aspect))

/** Shortest distance that shows the customer and a rider (x, z) away, looking at the point halfway between them. */
export function distanceFor(x:number, z:number, dx:number, dz:number, aspect:number) {
  let distance = closeUp(aspect)
  const inside = () => [-.5,.5].every(half => [-.6,.9].every(y => {
    const at = project(x*half,y,z*half,dx,dz,distance,aspect)
    return Math.abs(at.x)<=side && at.y<=top && at.y>=bottom
  }))
  while (distance<26 && !inside()) distance += .25
  return distance
}

/** Eases towards the rider while they are seen. It remembers the last sighting, so it never tracks a hidden rider. */
export class Framing {
  private amount = 0
  private last = 0
  x = 0
  z = 0

  reset() { this.amount = this.x = this.z = 0 }

  update(seen:{ x:number; z:number } | null, ms:number, calm:boolean) {
    const step = Math.max(0,Math.min(.1,(ms-this.last)/1000))/.4
    this.last = ms
    if (seen) { this.x = seen.x; this.z = seen.z }
    this.amount = calm ? Number(!!seen) : Math.max(0,Math.min(1,this.amount+(seen ? step : -step)))
    if (!this.amount) this.x = this.z = 0
    return this.amount*this.amount*(3-2*this.amount)
  }
}
