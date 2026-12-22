import type { Order } from '../shared'

export const DAY_MS = 86_400_000
export const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export function quickOrder(
  orders: readonly Order[], districtId?: string, previousId?: string, random = Math.random
): Order {
  if (!orders.length) throw new Error('No playable orders')
  const district = orders.filter(order => order.map.id === districtId)
  const pool = district.length ? district : orders
  const fresh = pool.filter(order => order.id !== previousId)
  const choices = fresh.length ? fresh : pool
  return choices[Math.floor(random() * choices.length)]
}

// Capture both values at the start. Never poll the clock during a delivery.
export function dailyOrder(orders: readonly Order[], nowMs = Date.now()) {
  if (!orders.length) throw new Error('No playable orders')
  const dayIndex = Math.floor(nowMs / DAY_MS)
  const districts = [...new Set(orders.map(order => order.map.id))].sort()
  const district = districts.at(dayIndex % districts.length)
  // Use code-unit ordering, independent of device locale and bundle order.
  const pool = orders.filter(order => order.map.id === district)
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  const cycle = Math.floor(dayIndex / districts.length) + pool[0].map.version
  return { order: pool.at(cycle % pool.length)!, day: utcDay(nowMs) }
}
