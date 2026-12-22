import './style.css'
import { createEngine } from './engine'
import { createView } from './art'
import { orders } from './world/orders'
import { mock } from './radio/mock'

const order = orders[0]
let game = createEngine(order, 'quick')
const canvas = document.querySelector('canvas')!
const view = createView(canvas)
const message = document.querySelector('p')!
const start = document.querySelector<HTMLButtonElement>('#start')!
const actions = document.querySelector<HTMLElement>('#actions')!
const heat = document.querySelector('#heat')!
const keys = new Set<string>()
message.textContent = order.opening
start.onclick = () => {
  start.hidden = true
  actions.hidden = false
  message.textContent = 'Try the radio. Ask about the tea stall or listen for the horn.'
}
document.querySelector<HTMLButtonElement>('#retry')!.onclick = () => {
  game = createEngine(order, 'quick')
  message.textContent = order.opening
}
document.querySelector<HTMLButtonElement>('#ask')!.onclick = () => {
  const stop = order.map.stops.find(s => s.id === game.state.stop)!
  const { ask } = mock('Above you?', stop)
  if (ask && ask !== 'facing') message.textContent = stop.facts[ask]
}
document.querySelector<HTMLButtonElement>('#horn')!.onclick = () => {
  message.textContent = game.honk()
}
canvas.onclick = e => {
  if (start.hidden) game.walkTo(view.tile(e.clientX, e.clientY))
}
window.addEventListener('keydown', e => keys.add(e.key.toLowerCase()))
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()))
window.addEventListener('blur', () => keys.clear())
const down = (a:string,b:string) => Number(keys.has(a) || keys.has(b))
let previous = performance.now()
function frame(ms:number) {
  if (start.hidden && !document.hidden) game.tick(Math.min((ms-previous)/1000,0.1),{
    x:down('d','arrowright')-down('a','arrowleft'),
    y:down('s','arrowdown')-down('w','arrowup')
  })
  previous = ms
  view.draw(game.state,ms)
  const time = Math.ceil(game.state.remaining)+' s'
  if (heat.textContent !== time) heat.textContent = time
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
