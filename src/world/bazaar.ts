import type { District } from '../shared'
import { grid, link, p, pair, sign, stop } from './layout'

const clock = stop('clock', p(16, 7), 'S', {
  above: 'A big clock over the striped awning', beside: 'Steaming food cart',
  across: 'The market stalls', sound: 'A clock ticking',
})
const cart = stop('cart', p(24, 21), 'N', {
  above: 'A striped awning', beside: 'Steaming food cart',
  across: 'A spinning bike wheel at the market', sound: 'A bicycle bell',
})
const laundry = stop('laundry', p(34, 14), 'W', {
  above: 'A washing machine sign', beside: 'Shop 7',
  across: 'The east market aisle', sound: 'A washer spinning',
})
const bikes = stop('bikes', p(6, 14), 'E', {
  above: 'A bicycle repair sign', beside: 'Shop 7',
  across: 'The west market aisle', sound: 'Air hissing from a pump',
})

link(clock, laundry, 'Laundry', 'Clock cart', p(34, 7))
link(clock, bikes, 'Bike repair', 'Clock cart', p(6, 7))
link(cart, bikes, 'Bike repair', 'Wheel cart', p(6, 21))
link(cart, laundry, 'Laundry', 'Wheel cart', p(34, 21))

const bazaar: District = {
  id: 'bazaar', name: 'Night Bazaar', version: 1, par: 26, pin: p(20, 12),
  stops: [clock, cart, laundry, bikes],
  grid: grid((x, y) => {
    if (x < 5 || x > 35 || y < 6 || y > 22) return 'X'
    if ((x === 6 || x === 34) && y >= 7 && y <= 21) return '='
    if ((y === 7 || y === 21) && x >= 6 && x <= 34) return '='
    // Offset entrances to the covered aisle make two shorter walking routes.
    if (y === 14 || (x === 14 && y < 14) || (x === 26 && y > 14)) return '.'
    if (x >= 8 && x <= 32 && y >= 9 && y <= 19) return 'X'
    return '.'
  }),
  signs: [
    sign(16, 6, 'clock', 'Snack cart'), sign(16, 9, 'cart', 'Market'),
    sign(24, 22, 'cart', 'Snack cart'), sign(24, 19, 'bike', 'Market'),
    sign(35, 14, 'laundry', 'Shop 7'), sign(5, 14, 'bike', 'Shop 7'),
  ],
}

export const bazaarOrders = [
  ...pair(bazaar, "By the striped food cart. There's steam everywhere.",
    ['clock', clock, p(20, 14)], ['wheel', cart, p(20, 14)]),
  ...pair(bazaar, "I'm outside Shop 7, by the market aisle.",
    ['wash', laundry, p(20, 7)], ['repair', bikes, p(20, 7)]),
]
