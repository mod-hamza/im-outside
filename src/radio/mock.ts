import type { Decision, Stop } from '../shared'
export function mock(message:string,stop:Stop):Decision {
  const text=message.toLowerCase().trim()
  if (/^(honk|beep)$/.test(text)) return {action:'honk'}
  if (/^(wait|stay|hold)$/.test(text)) return {action:'hold'}
  if (/^(go to |head to )?(bakery|clinic|tea stall)$/.test(text)) {
    const edge=stop.edges.find(e=>text.endsWith(e.sign.toLowerCase()))
    if(edge) return {action:'call',to:edge.to}
  }
  if (/above|overhead/.test(text)) return {action:'call',ask:'above'}
  if (/across|opposite/.test(text)) return {action:'call',ask:'across'}
  return {action:'clarify'}
}
