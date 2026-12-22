import type { Point } from '../shared'

// Walk back two consecutive tile transitions to register one wrong turn.
// Further retracing belongs to the same detour, even around corners. A
// one-tile correction, a blocked step and a different viable path are free.
export function backtracks(start: Point) {
  let route = [start]
  let reversed = 0
  return {
    step(tile: Point) {
      const previous = route.at(-2)
      if (previous && previous.x === tile.x && previous.y === tile.y) {
        route.pop()
        return ++reversed === 2
      }
      route.push(tile)
      reversed = 0
      return false
    },
    // A new meeting point can legitimately send you back the way you came.
    redirect(tile: Point) {
      route = [tile]
      reversed = 0
    },
  }
}
