import type { District, Order, Point, Stop } from '../../shared'
import { clear } from '../../engine/grid'
import { link, p, sign, stop } from '../layout'

type Shape = 'arcade' | 'rail' | 'steps' | 'waist' | 'cross'
export interface Plan {
  id: string
  name: string
  shape: Shape
  seed: number
  // Match the north and south stops of each block, or the two ends of each street.
  columns: boolean
  pairs: [Clue, Clue]
}

const icons = {
  tank: ['Water tank', 'A yellow tank with a ladder', 'Water running'],
  fish: ['Fish shutter', 'A fish painted on a shutter', 'Metal shutters rattling'],
  bread: ['Bakery', 'A golden loaf of bread', 'An oven timer'],
  cross: ['Clinic', 'A green cross', 'An ambulance siren'],
  bus: ['Bus stop', 'A blue bus sign', 'Bus brakes hissing'],
  clock: ['Clock', 'A big white clock', 'A ticking clock'],
  bike: ['Bike repair', 'A bicycle with spinning wheels', 'A bicycle bell'],
  laundry: ['Laundry', 'A washing machine', 'A washer spinning'],
  bell: ['Bell', 'A hanging gold bell', 'A bell ringing'],
  suitcase: ['Suitcase', 'A red suitcase sign', 'Bags rolling along'],
  fan: ['Fan', 'A fan with three blades', 'A fan whirring'],
  news: ['Newspaper', 'A folded newspaper', 'Newspapers flapping'],
} as const
type Icon = keyof typeof icons
type Clue = [label: string, first: Icon, second: Icon]
const W = 40, H = 28
const index = (at: Point) => at.y * W + at.x

// Expand one wave per curb. Equal values on two fronts are possible player
// spawns that give neither answer an advantage, even after taking shortcuts.
function distances(grid: string[], at: Point) {
  const steps = new Int16Array(W * H).fill(-1)
  const queue = new Uint16Array(W * H)
  queue[0] = index(at)
  steps[queue[0]] = 0
  let end = 1
  for (let i = 0; i < end; i++) {
    for (const offset of [1, -1, W, -W]) {
      const next = queue[i] + offset
      const cell = grid[Math.floor(next / W)]?.[next % W]
      if (steps[next] === -1 && (cell === '.' || cell === '=')) {
        steps[next] = steps[queue[i]] + 1
        queue[end++] = next
      }
    }
  }
  return steps
}

function starts(map: District) {
  const { stops, grid } = map
  const paths = stops.map(s => distances(grid, s.pickup))
  const exits = stops.map(stop => stop.edges.map(({ path, to }) => {
    const length = path.slice(1).reduce((n, q, j) =>
      n + Math.abs(q.x - path[j].x) + Math.abs(q.y - path[j].y), 0)
    const walk = paths[stops.findIndex(s => s.id === to)]
    return (i: number) => 2 + Math.max(length / 4, walk[i] / 3)
  }))
  const orders: Order[] = []
  for (const first of [0, 2]) {
    const pair = stops.slice(first, first + 2)
    const direct = paths[first]
    let spawn: Point | undefined
    let best = -Infinity
    for (let i = 0; i < direct.length; i++) {
      const steps = direct[i]
      if (steps < 16 || steps !== paths[first + 1][i]) continue
      if (paths.some(path => path[i] < 6 || path[i] > 60)) continue
      const at = p(i % W, Math.floor(i / W))
      if (at.x < 5 || at.x > 34) continue
      if (pair.some(s => clear(grid, at, s.at))) continue
      // Both riders need an exit that genuinely saves time, even including
      // the call fee. The customer can walk while the scooter is moving.
      const seconds = pair.map((_, n) => Math.min(...exits[first + n].map(time => time(i))))
      // Leave margin for the engine's handoff radius and dwell time.
      const gain = steps / 3 - Math.max(...seconds)
      if (gain < 1.75) continue
      const gaps = pair.map(s => Math.hypot(s.at.x - at.x, s.at.y - at.y))
      const centre = Math.hypot(at.x - map.pin.x, at.y - map.pin.y)
      // Favor a detour, comparable horn range and a pin in view. Round
      // before tie breaking in scan order, independent of Math.hypot ulps.
      const score = Math.round(100 * (steps - Math.max(...gaps) + gain * 2
        - Math.abs(gaps[0] - gaps[1]) - centre * 0.4))
      if (score > best) {
        best = score
        spawn = at
      }
    }
    if (!spawn) return []
    // Four seconds of decision time over the longer pair's perfect walk.
    map.par = Math.max(map.par, 4 + Math.ceil(direct[index(spawn)] / 3))
    for (const rider of pair) orders.push({
      id: map.id + '-' + rider.id, map, spawn, start: rider.id,
      opening: "I'm outside " + rider.facts.beside + ', by the crossing.',
    })
  }
  return orders
}

// A seed determines block widths, road bends, alleys and which clue sits
// at which curb. No browser RNG, locale, clock or environment dependency.
export function generate(plan: Plan): Order[] {
  let state = plan.seed
  const pick = (n: number) => (state = (state * 48271) % 2147483647) % n
  const { shape } = plan
  const cells = Array.from({ length: H }, () => Array<string>(W).fill('X'))
  const stops: Stop[] = []
  const signs: District['signs'] = []
  const map: District = {
    id: 'gen-' + plan.id, name: plan.name, version: 1, signs, stops,
    grid: [], pin: p(19, 14), par: 0,
  }
  function draw(tile: string, ...path: Point[]) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i]
      const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y)
      const steps = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))
      for (let k = 0; k <= steps; k++) {
        const x = a.x + k * dx, y = a.y + k * dy
        if (cells[y][x] !== '=') cells[y][x] = tile
      }
    }
  }

  const middle = shape === 'cross' ? 19 + pick(2) : 18 + pick(4)
  const west = 3 + pick(3), east = 34 + pick(3)
  const left = shape === 'cross' ? 7 + pick(3) : 9 + pick(4)
  const right = shape === 'cross' ? 31 + pick(3) : 27 + pick(4)
  const north = 6 + pick(2), south = 20 + pick(3)
  const step = shape === 'steps' ? 2 + pick(3) : 0
  const skew = pick(2) ? step : -step
  const corners = [
    p(left, north + Math.max(skew, 0)), p(right, north - Math.min(skew, 0)),
    p(left, south + Math.min(skew, 0)), p(right, south - Math.max(skew, 0)),
  ]
  function curb(at: Point, label: string, icon: Icon) {
    const top = at.y < 14
    const [, above, sound] = icons[icon]
    const s = stop(icon, at, top ? 'S' : 'N', { above, sound, beside: label, across: '' })
    stops.push(s)
    signs.push(sign(at.x, at.y + (top ? -2 : 2), icon, label))
    return s
  }
  const sites = Array<Stop>(4)
  const positions = plan.columns ? [0, 2, 1, 3] : [0, 1, 2, 3]
  for (const [i, [label, a, b]] of plan.pairs.entries()) {
    const [first, second] = pick(2) ? [a, b] : [b, a]
    const j = positions[i * 2], k = positions[i * 2 + 1]
    sites[j] = curb(corners[j], label, first)
    sites[k] = curb(corners[k], label, second)
  }
  function road(a: Stop, b: Stop, ...bends: Point[]) {
    link(a, b, icons[b.id as Icon][0], icons[a.id as Icon][0], ...bends)
    draw('=', a.at, ...bends, b.at)
  }

  // Fold the two high streets into opposing steps or an hourglass. A
  // through avenue adds two three-way decisions to the outer circuit.
  if (shape === 'cross') {
    const up = curb(p(middle, north), 'Bakery', 'bread')
    const down = curb(p(middle, south), 'Clinic', 'cross')
    road(sites[0], up)
    road(up, sites[1])
    road(sites[2], down)
    road(down, sites[3])
    road(up, down)
  } else for (const i of [0, 2]) {
    const a = sites[i], b = sites[i + 1]
    const y = a.at.y
    if (shape === 'steps') {
      const bend = middle + pick(5) - 2
      road(a, b, p(bend, y), p(bend, b.at.y))
    } else if (shape === 'waist') {
      const x1 = middle - 3 - pick(2), x2 = middle + 3 + pick(2)
      const notch = y + (i ? -1 : 1) * (2 + pick(2))
      road(a, b, p(x1, y), p(x1, notch), p(x2, notch), p(x2, y))
    } else road(a, b)
  }
  for (const [i, x] of [west, east].entries()) {
    const a = sites[i], b = sites[i + 2]
    const bend: Point[] = []
    if (shape !== 'rail' && (shape !== 'arcade' || plan.columns) && pick(2)) {
      const dx = (3 + pick(4)) * (i ? -1 : 1)
      bend.push(p(x, 12), p(x + dx, 12), p(x + dx, 16), p(x, 16))
    }
    road(a, b, p(x, a.at.y), ...bend, p(x, b.at.y))
  }
  // Make pavements a tile wide, keeping the road network authoritative.
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (cells[y][x] === '=') draw('.', p(x - 1, y - 1), p(x + 1, y - 1),
      p(x + 1, y + 1), p(x - 1, y + 1), p(x - 1, y - 1))
  }
  function alley(x: number, bottom: number, turn: number) {
    const from = cells.findIndex(row => row[x] === '=')
    const to = cells.map(row => row[bottom]).lastIndexOf('=')
    draw('.', p(x, from), p(x, turn), p(bottom, turn), p(bottom, to))
  }
  if (shape === 'rail') {
    for (let y = 12; y <= 16; y++) draw('#', p(west + 2, y), p(east - 2, y))
    const bridge = middle + pick(7) - 3
    if (plan.columns) {
      for (const x of [left + 2, right - 2]) draw('.', p(x, north), p(x, south))
    } else draw('.', p(bridge, north), p(bridge, south))
    for (const y of [11, 17]) draw('.', p(west, y), p(east, y))
  } else {
    for (const x of [left, right]) {
      const offset = () => Math.max(west + 1, Math.min(east - 1, x - 3 + pick(7)))
      const a = offset(), b = offset()
      alley(a, b, 13 + pick(3))
    }
    if (shape === 'arcade') {
      const x = middle + pick(5) - 2
      if (plan.columns) draw('.', p(x, north), p(x, south))
      else draw('#', p(west + 2, 14), p(east - 2, 14))
      for (const y of plan.columns ? [11, 17] : [13, 15]) draw('.', p(west, y), p(east, y))
    } else if (shape === 'cross') {
      draw('.', p(west, 14), p(east, 14))
    } else {
      const direction = pick(2) ? 1 : -1
      draw('.', p(west, 14 - direction), p(middle, 14 - direction),
        p(middle, 14 + direction), p(east, 14 + direction))
    }
  }
  map.grid = cells.map(row => row.join(''))
  for (const rider of stops) {
    const x = rider.at.x, dy = rider.facing === 'S' ? 1 : -1
    const row = cells[rider.at.y + dy * 2]
    rider.facts.across = row[x] === '=' ? 'An intersecting street'
      : row[x] === '.' ? 'A pedestrian path'
      : row[x - 1] === '.' ? 'A building with a path on its west side'
      : row[x + 1] === '.' ? 'A building with a path on its east side'
      : 'A row of buildings'
  }
  // Put the approximate pin on the nearest central obstacle.
  let best = Infinity
  cells.forEach((row, y) => row.forEach((tile, x) => {
    const distance = Math.abs(x - middle) + Math.abs(y - 14)
    if ((tile === 'X' || tile === '#') && distance < best) {
      best = distance
      map.pin = p(x, y)
    }
  }))
  return starts(map)
}
