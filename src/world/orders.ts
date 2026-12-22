import type { Order } from '../shared'
import { twinOrders } from './twin'
import { bazaarOrders } from './bazaar'
import { platformOrders } from './platform'

// Keep the first launch stable. Only publish scenarios that pass the map checks.
export const orders: Order[] = [...twinOrders, ...bazaarOrders, ...platformOrders]
