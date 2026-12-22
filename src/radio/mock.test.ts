import { expect, test } from 'vitest'
import { orders } from '../world/orders'
import { mock } from './mock'
test('mock only selects a signed exit',()=>{
  const tea=orders[0].map.stops[0]
  expect(mock('Go to bakery',tea).to).toBe('bread')
  expect(mock('Do not go to bakery',tea).to).toBeUndefined()
})
