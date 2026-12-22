import type { Order } from '../../shared'
import { generate, type Plan } from './neighbourhood'

// A finite challenge set. Keep the seeds, signs and ordering stable across
// clients. A geometry or clue change needs a content version bump.
const plans: Plan[] = [
  // Two different turns can deliver to the same meeting point.
  { id: 'junction', name: 'Meeting Point', shape: 'cross', seed: 246, columns: false,
    pairs: [['Tea Room', 'clock', 'fan'], ['Gate 5', 'fish', 'tank']] },
  { id: 'paper', name: 'Paper Arcade', shape: 'arcade', seed: 898, columns: true,
    pairs: [['Kiosk 3', 'news', 'bike'], ['Kiosk 7', 'bell', 'clock']] },
  { id: 'poppy', name: 'Poppy Steps', shape: 'steps', seed: 195, columns: false,
    pairs: [['Tea Table', 'fish', 'fan'], ['Shop 8', 'laundry', 'bike']] },
  { id: 'express', name: 'Last Train', shape: 'rail', seed: 189, columns: false,
    pairs: [['Exit 4', 'suitcase', 'clock'], ['Exit 9', 'news', 'bell']] },
  { id: 'silk', name: 'Silk Market', shape: 'waist', seed: 193, columns: false,
    pairs: [['Hall 2', 'laundry', 'fan'], ['Hall 6', 'bread', 'fish']] },
  // Here the matching signs are across the avenue from one another.
  { id: 'avenue', name: 'Copper Avenue', shape: 'cross', seed: 136, columns: true,
    pairs: [['Door 3', 'clock', 'bike'], ['Door 6', 'bell', 'tank']] },
  { id: 'wall', name: 'Ribbon Wall', shape: 'arcade', seed: 466, columns: false,
    pairs: [['Tea Hut', 'tank', 'clock'], ['Tea Stop', 'fish', 'bread']] },
  { id: 'switch', name: 'Switchback', shape: 'steps', seed: 631, columns: true,
    pairs: [['Shop 1', 'bike', 'cross'], ['Shop 2', 'news', 'laundry']] },
  { id: 'shuttle', name: 'Twin Bridges', shape: 'rail', seed: 599, columns: true,
    pairs: [['Stand 2', 'bus', 'suitcase'], ['Stand 8', 'fan', 'news']] },
  { id: 'sands', name: 'Hourglass', shape: 'waist', seed: 600, columns: true,
    pairs: [['Gate 1', 'clock', 'fish'], ['Gate 9', 'bell', 'bread']] },
]

export const generatedOrders: Order[] = plans.flatMap(generate)
