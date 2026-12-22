import type { District, Facing, Order, Point, Stop } from '../shared'

export const p = (x: number, y: number): Point => ({ x, y })
export const sign = (x: number, y: number, icon: string, label: string) => ({ x, y, icon, label })

export function grid(tile: (x: number, y: number) => '.' | '=' | '#' | 'X'): string[] {
  return Array.from({ length: 28 }, (_, y) =>
    Array.from({ length: 40 }, (_, x) => tile(x, y)).join(''))
}

export function stop(id: string, at: Point, facing: Facing, facts: Stop['facts']): Stop {
  return { id, at, pickup: { ...at }, facing, facts, edges: [] }
}

// Each road gets a matching return trip. Bend points are part of the same turn.
export function link(a: Stop, b: Stop, toB: string, toA: string, ...bends: Point[]) {
  const path = [a.at, ...bends, b.at]
  a.edges.push({ to: b.id, sign: toB, path })
  b.edges.push({ to: a.id, sign: toA, path: [...path].reverse() })
}

export function pair(map: District, opening: string,
  first: [string, Stop, Point], second: [string, Stop, Point]): Order[] {
  return [first, second].map(([id, rider, spawn]) => ({
    id: map.id + '-' + id, map, spawn, start: rider.id, opening,
  }))
}
