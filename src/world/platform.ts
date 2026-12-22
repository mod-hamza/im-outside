import type { District } from '../shared'
import { grid, link, p, pair, sign, stop } from './layout'

const bell = stop('bell', p(15, 8), 'S', {
  above: 'A bell under the entrance canopy', beside: 'Taxi row',
  across: 'A giant painted suitcase', sound: 'A bell ringing',
})
const fan = stop('fan', p(15, 20), 'N', {
  above: 'A fan under the entrance canopy', beside: 'Taxi row',
  across: 'A newspaper kiosk', sound: 'A fan rattling',
})
const one = stop('ramp-one', p(24, 8), 'S', {
  above: 'A big number 1', beside: 'Footbridge ramp',
  across: 'The path over the tracks', sound: 'A train braking',
})
const two = stop('ramp-two', p(24, 20), 'N', {
  above: 'A big number 2', beside: 'Footbridge ramp',
  across: 'The path over the tracks', sound: 'A train pulling out',
})

link(bell, one, 'Ramp 1', 'Bell entrance')
link(fan, two, 'Ramp 2', 'Fan entrance')
link(bell, fan, 'Fan entrance', 'Bell entrance', p(4, 8), p(4, 20))
link(one, two, 'Ramp 2', 'Ramp 1', p(36, 8), p(36, 20))

const platform: District = {
  id: 'platform', name: 'Platform Zero', version: 2, par: 30, pin: p(15, 14),
  stops: [bell, fan, one, two],
  grid: grid((x, y) => {
    if (x < 3 || x > 37 || y < 7 || y > 21) return 'X'
    if ((x === 4 || x === 36) && y >= 8 && y <= 20) return '='
    if ((y === 8 || y === 20) && x >= 4 && x <= 36) return '='
    if (x > 4 && x < 36 && y >= 12 && y <= 16 && x !== 24) return '#'
    return '.'
  }),
  signs: [
    sign(15, 7, 'bell', 'Main entrance'), sign(15, 11, 'suitcase', 'Taxi'),
    sign(15, 21, 'fan', 'Main entrance'), sign(15, 17, 'news', 'Taxi'),
    sign(24, 7, 'bridge', 'Ramp 1'), sign(24, 21, 'bridge', 'Ramp 2'),
  ],
}

// Each pair shares a spawn that is hidden from, and equally far from, both answers.
const eastPavement = p(37, 14)
const westPavement = p(3, 14)

export const platformOrders = [
  ...pair(platform, 'Outside the main entrance, next to the taxi row.',
    ['bell', bell, eastPavement], ['fan', fan, eastPavement]),
  ...pair(platform, "I'm right at the foot of the bridge.",
    ['one', one, westPavement], ['two', two, westPavement]),
]
