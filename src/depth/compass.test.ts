import { expect, test } from 'vitest'
import { Compass } from './compass'

test('screen controls and horn captions stay in agreement through every orbit', () => {
  const compass = new Compass()
  const screen = [{x:0,y:-1}, {x:1,y:0}, {x:0,y:1}, {x:-1,y:0}]
  const sides = ['top','right','bottom','left']
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const world = (j+4-i)%4
      expect(compass.direction(screen[j])).toEqual(screen[world])
      expect(compass.side('Beep! Nearby, towards the '+sides[world]+'.')).toBe('Beep! Nearby, towards the '+sides[j]+'.')
    }
    expect(compass.side('Beep! Very close!')).toBe('Beep! Very close!')
    compass.orbit(1)
  }
  compass.orbit(-1)
  expect(compass.direction({x:1,y:1})).toEqual({x:-1,y:1})
  compass.orbit(0)
  expect(compass.direction({x:1,y:1})).toEqual({x:1,y:1})
})

test('the spatial listener rotates with the actual camera and preserves separation', () => {
  const compass = new Compass()
  for (let i = 0; i < 4; i++) {
    const angle = .462+i*Math.PI/2
    const rear = compass.listener({ x: Math.sin(angle), y: Math.cos(angle) })
    expect(rear.x).toBeCloseTo(0)
    expect(rear.y).toBeCloseTo(1)
    const offset = compass.listener({ x: -3, y: 4 })
    expect(Math.hypot(offset.x,offset.y)).toBeCloseTo(5)
    compass.orbit(1)
  }
})
