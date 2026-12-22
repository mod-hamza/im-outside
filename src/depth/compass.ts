import type { Point } from '../shared'

// A quarter orbit puts the camera east. Looking west, screen-right is north.
export class Compass {
  turns = 0

  orbit(delta: number) {
    this.turns = delta ? (this.turns + Math.sign(delta) + 4) % 4 : 0
  }

  direction({ x,y }: Point): Point {
    for (let i = 0; i < this.turns; i++) [x,y] = [y,-x]
    return { x: x || 0, y: y || 0 }
  }

  side(caption: string) {
    const edges = ['top', 'right', 'bottom', 'left']
    return caption.replace(/(towards the )(top|right|bottom|left)\.$/,
      (_, prefix, edge) => prefix + edges[(edges.indexOf(edge) + this.turns) % 4] + '.')
  }
}
