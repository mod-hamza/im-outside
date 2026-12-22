import type { Decision, Facing, Stop } from '../shared.js'
import { relativeTurn } from './rules.js'

// Only exact shortcuts are understood offline. Free-form dialogue stays in the draft.
export function mock(message: string, stop: Stop, facing: Facing = stop.facing): Decision {
  const text = message.toLowerCase().trim().replace(/[.!?]+$/, '')
  if (/^(honk|beep|just beep once)$/.test(text)) return { action: 'honk' }
  if (/^(wait|stay|stay there|hold|wait there)$/.test(text)) return { action: 'hold' }
  if (/^(above|above you|overhead|what's above you|what can you see above you)$/.test(text))
    return { action: 'call', ask: 'above' }
  if (/^(across|opposite|what's across from you)$/.test(text))
    return { action: 'call', ask: 'across' }
  if (/^(beside|nearby|what's nearby)$/.test(text)) return { action: 'call', ask: 'beside' }
  if (text === 'facing' || text === 'sound') return { action: 'call', ask: text }
  const sign = /^(?:go to|head to|head towards?) (?:the )?(.+)$/.exec(text)?.[1]
  const turn = /^(?:(?:turn|take|go) )?(?:your )?(right|left|straight|back)$/.exec(text)?.[1]
  const matches = stop.edges.filter(e => sign === e.sign.toLowerCase() || turn === relativeTurn(e, facing))
  return matches.length === 1 ? { action: 'call', to: matches[0].to } : { action: 'clarify' }
}
