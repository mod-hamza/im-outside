import type { District } from '../shared'
import { grid, link, p, pair, sign, stop } from './layout'

const tea = stop('tea', p(20, 12), 'S', {
  above: 'Yellow water tank with a ladder', beside: 'Tea stall',
  across: 'A brick wall', sound: 'Street traffic',
})
const bread = stop('bread', p(6, 12), 'S', {
  above: 'Bread sign', beside: 'Bakery', across: 'Bus stop 4', sound: 'The oven timer',
})
const clinic = stop('clinic', p(34, 12), 'S', {
  above: 'Green cross', beside: 'Clinic', across: 'Bus stop 9', sound: 'A bus pulling in',
})
// Park just west of the southern sign. The tutorial spawn must never be a pickup.
const fish = stop('fish', p(18, 14), 'N', {
  above: 'A shutter painted with a fish', beside: 'Tea stall',
  across: 'A brick wall', sound: 'A kettle whistling',
})
const west = stop('bus-west', p(6, 14), 'N', {
  above: 'A bus sign marked 4', beside: 'Bus stop',
  across: 'A bakery with a bread sign', sound: 'Leaves rustling',
})
const east = stop('bus-east', p(34, 14), 'N', {
  above: 'A bus sign marked 9', beside: 'Bus stop',
  across: 'A clinic with a green cross', sound: 'A bus pulling in',
})

link(tea, bread, 'Bakery', 'Tea stall')
link(tea, clinic, 'Clinic', 'Tea stall')
link(fish, west, 'Bakery bus stop', 'Tea stall')
link(fish, east, 'Clinic bus stop', 'Tea stall')
link(bread, west, 'Bus stop 4', 'Bakery', p(3, 12), p(3, 14))
link(clinic, east, 'Bus stop 9', 'Clinic', p(36, 12), p(36, 14))

const twin: District = {
  id: 'twin', name: 'Twin Gates', version: 1, par: 22, pin: p(20, 13),
  stops: [tea, bread, clinic, fish, west, east],
  grid: grid((x, y) => {
    if (y < 11 || y > 15 || x < 2 || x > 37) return 'X'
    if (y === 13 && x >= 7 && x <= 33) return '#'
    // Foot traffic can squeeze past the wall at 6 and 34. Scooters turn farther out.
    if ((y === 12 || y === 14) && x >= 3 && x <= 36) return '='
    if (y === 13 && (x === 3 || x === 36)) return '='
    return '.'
  }),
  signs: [
    sign(20, 11, 'tank', 'Gate 2'), sign(20, 15, 'fish', 'Gate 2'),
    sign(6, 11, 'bread', 'Bakery'), sign(34, 11, 'cross', 'Clinic'),
    sign(6, 15, 'bus', 'Bus 4'), sign(34, 15, 'bus', 'Bus 9'),
    sign(10, 15, 'tree', 'Palm'),
  ],
}

export const twinOrders = [
  ...pair(twin, "I'm outside. Gate 2, beside the tea stall.",
    ['intro', tea, p(20, 14)], ['fish', fish, p(18, 12)]),
  ...pair(twin, "I'm waiting by the bus stop at the end of the wall.",
    ['palm', west, p(16, 12)], ['cross', east, p(16, 12)]),
]
