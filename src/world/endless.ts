import type { District, Order, Point, Stop } from '../shared'
import { clear, route } from '../engine/grid'
import { grid, link, p, sign, stop } from './layout'

// One seed always builds the same street. A layout is only used once it is proven fair below.
type Look = { icon: string; above: string; sound: string; name: string }
type Place = Look & { label: string; beside: string }

// The rider's first line fits both twins. Only what hangs above them tells them apart.
const twins: { opening: string; beside: string; label: string; looks: Look[] }[] = [
  { opening: "I'm outside. Gate 2, beside the tea stall.", beside: 'Tea stall', label: 'Gate 2', looks: [
    { icon: 'tank', above: 'Yellow water tank with a ladder', sound: 'Water dripping', name: 'Water tank' },
    { icon: 'fish', above: 'A shutter painted with a fish', sound: 'A kettle whistling', name: 'Painted fish' },
    { icon: 'laundry', above: 'A washing machine sign', sound: 'A washer spinning', name: 'Washing machine' },
  ] },
  { opening: "By the striped food cart. There's steam everywhere.", beside: 'Steaming food cart', label: 'Snack cart', looks: [
    { icon: 'clock', above: 'A big clock', sound: 'A clock ticking', name: 'Big clock' },
    { icon: 'fan', above: 'A spinning fan', sound: 'A fan rattling', name: 'Spinning fan' },
    { icon: 'bell', above: 'A yellow bell', sound: 'A bell ringing', name: 'Yellow bell' },
  ] },
  { opening: "I'm right outside Shop 7. You can't miss it.", beside: 'Shop 7', label: 'Shop 7', looks: [
    { icon: 'bike', above: 'A bicycle repair sign', sound: 'Air hissing from a pump', name: 'Bike sign' },
    { icon: 'suitcase', above: 'A giant painted suitcase', sound: 'Wheels rattling on tiles', name: 'Giant suitcase' },
    { icon: 'laundry', above: 'A washing machine sign', sound: 'A washer spinning', name: 'Washing machine' },
  ] },
]
const others: Place[] = [
  { icon: 'bread', label: 'Bakery', name: 'Bakery', above: 'Bread sign', beside: 'Bakery', sound: 'The oven timer' },
  { icon: 'cross', label: 'Clinic', name: 'Clinic', above: 'Green cross', beside: 'Clinic', sound: 'A door buzzer' },
  { icon: 'bus', label: 'Bus 4', name: 'Bus stop', above: 'A bus sign marked 4', beside: 'Bus stop', sound: 'A bus pulling in' },
  { icon: 'news', label: 'News', name: 'Newsstand', above: 'A newspaper sign', beside: 'Newsstand', sound: 'Pages flapping' },
  { icon: 'tree', label: 'Palm', name: 'Palm tree', above: 'A tall palm tree', beside: 'A planter', sound: 'Leaves rustling' },
]

function random(seed: number) {
  let n = seed | 0
  return () => {
    n = (n + 0x6D2B79F5) | 0
    let t = Math.imul(n ^ (n >>> 15), 1 | n)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const span = (path: Point[]) =>
  path.slice(1).reduce((n, at, i) => n + Math.abs(at.x - path[i].x) + Math.abs(at.y - path[i].y), 0)

// Seconds for a player who knows the answer: on foot alone, and with one call for each turn.
export function odds({ map, spawn, start }: Order) {
  const walk = (s: Stop) => ((route(map.grid, spawn, s.pickup)?.length ?? Infinity) - 1) / 3
  const from = map.stops.find(s => s.id === start)!
  const calls = from.edges.map(e =>
    2 + Math.max(span(e.path) / 4, walk(map.stops.find(s => s.id === e.to)!)))
  return { foot: walk(from), good: Math.min(...calls), bad: Math.max(...calls),
    furthest: Math.max(...map.stops.map(walk)) }
}

function draft(id: string, next: () => number): Order | null {
  const int = (from: number, to: number) => from + Math.floor(next() * (to - from + 1))
  const take = <T>(list: T[]) => list.splice(int(0, list.length - 1), 1)[0]

  // Two streets, a loop road around the ends, and a wall or a block of houses between them.
  const thick = [1, 1, 3, 5][int(0, 3)], solid = thick > 1 && next() < 0.7 ? 'X' : '#'
  const lane = thick > 1 ? 1 : 0
  const north = int(9, 11), south = north + thick + 1 + lane * 2
  const left = int(3, 7), right = int(32, 36)
  const wallFrom = left + int(2, 4), wallTo = right - int(2, 4)
  const alley = next() < 0.5 ? int(wallFrom + 3, wallTo - 3) : -1
  const cells = grid((x, y) => {
    if (x < left - 1 || x > right + 1 || y < north - 1 || y > south + 1) return 'X'
    if ((y === north || y === south) && x >= left && x <= right) return '='
    if ((x === left || x === right) && y > north && y < south) return '='
    if (y > north + lane && y < south - lane && x >= wallFrom && x <= wallTo && x !== alley) return solid
    return '.'
  })

  // Three stops a street. The road loop gives each one a turn in both directions.
  const row = () => [int(left + 3, left + 7), int(17, 22), int(right - 7, right - 3)]
  const spots = [...row().map(x => p(x, north)), ...row().reverse().map(x => p(x, south))]
  if (alley >= 0 && spots.some(s => Math.abs(s.x - alley) < 3)) return null
  const { opening, beside, label, looks } = twins[int(0, twins.length - 1)]
  const pair = [...looks], used = [take(pair), take(pair)]
  const slots = spots.map((_, i) => i), rider = take(slots), decoy = take(slots)
  const spare = others.filter(o => used.every(u => u.icon !== o.icon))
  const stops = spots.map((at, i) => {
    const place: Place = i === rider ? { ...used[0], beside, label } : i === decoy ? { ...used[1], beside, label } : take(spare)
    const made = stop('s' + i, at, at.y === north ? 'S' : 'N', { above: place.above, beside: place.beside, sound: place.sound,
      across: solid === 'X' ? 'A row of houses' : 'A long brick wall' })
    return { made, place }
  })
  stops.forEach(({ made: a, place: from }, i) => {
    const { made: b, place: to } = stops[(i + 1) % 6]
    const bends = i === 2 ? [p(right, north), p(right, south)] : i === 5 ? [p(left, south), p(left, north)] : []
    link(a, b, to.name, from.name, ...bends)
  })

  const map: District = {
    id, name: 'Side Street ' + id.split('-')[1], version: 1, par: 0, grid: cells,
    pin: p(spots[rider].x, Math.round((north + south) / 2)), stops: stops.map(s => s.made),
    signs: stops.map(({ made: { at }, place }) => sign(at.x, at.y === north ? north - 1 : south + 1, place.icon, place.label)),
  }
  const floor: Point[] = []
  cells.forEach((line, y) => [...line].forEach((c, x) => { if (c === '.' || c === '=') floor.push(p(x, y)) }))
  return { id, map, spawn: floor[int(0, floor.length - 1)], start: 's' + rider, opening }
}

function fair(order: Order) {
  const { map, spawn, start } = order
  const from = map.stops.find(s => s.id === start)!
  if (map.stops.some(s => Math.hypot(s.at.x - spawn.x, s.at.y - spawn.y) <= 1.5)) return false
  if (clear(map.grid, spawn, from.at)) return false
  const { foot, good, bad, furthest } = odds(order)
  return foot >= 7 && furthest <= 18 // Hidden, a real walk, and never hopeless without the radio.
    && foot - good >= 2.5 // One clear call beats walking.
    && bad - good >= 2.5 // The wrong turn hurts.
}

export function endlessOrder(seed: number): Order {
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 2 ** 31 - 1) throw new Error('Unknown street')
  const next = random(seed)
  for (let i = 0; i < 5000; i++) {
    const order = draft('street-' + seed, next)
    if (!order || !fair(order)) continue
    const { foot } = odds(order)
    return { ...order, map: { ...order.map, par: Math.ceil(foot * 1.2 + 10) } }
  }
  throw new Error('No fair street for seed ' + seed)
}
