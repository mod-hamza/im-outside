import type { Decision, Facing, Slot, Stop } from '../shared.js'
import { landmarkWords, legal } from './rules.js'

// Plain questions and single turns, matched as whole phrases. Anything with a condition,
// a refusal, a second step or an unknown word stays in the draft for the live radio.
const manners = /\b(?:please|pls|thanks|thank you|cheers|hey|hi|hello|ok|okay|mate|bro|buddy|rider|sir|now|just)\b/g
const request = /^(?:(?:can|could|would|will) you|you (?:can|should|need to|have to|must)|i (?:want|need) you to|try to) /

const seeing = "(?:(?:tell me |describe )?(?:what|which)(?:'s| is| are)?(?: there)?|what (?:can|do) you see|(?:can|do) you see anything|(?:is there )?anything)"
const near = '(?:right |directly |standing |parked )?'
const thing = "(?: (?:you|there|(?:you )?(?:at|by) the|your|the)((?: \\w+){0,3}))?"
const view = (place: string) => new RegExp(`^(?:${seeing} )?${near}(?:${place})${thing}$`)
const questions: [Slot, RegExp][] = [
  ['above', view('above|over|overhead|on top of|up above')],
  ['across', view('across|across from|opposite')],
  ['beside', view('beside|next to|nearby|near')],
  ['beside', /^what (?:shop |stall |place |building )?are you (?:standing |parked |right )*(?:beside|next to|near|by)$/],
  ['above', /^(?:look up|what (?:sign|landmark)(?:'s| is) (?:above|over) you)$/],
  ['sound', /^(?:sounds?|any sounds?|listen|what (?:can|do) you hear|(?:can|do) you hear anything|what(?:'s| is) that (?:sound|noise))$/],
  ['facing', /^(?:facing|(?:which|what) (?:way|direction) are you (?:facing|looking|pointing)|where are you facing)$/],
]
const honk = /^(?:(?:honk|beep)(?: (?:once|again|your horn|the horn|for me))?|(?:sound|use|hit|press) (?:your|the) horn|give me a (?:honk|beep))$/
const hold = /^(?:(?:wait|stay|stop|hold)(?: (?:on|there|here|put|still|right there|where you are|for me))?|(?:don't|do not) (?:move|go anywhere))(?: i'm (?:coming|on my way))?$/

const way = "(?:(?:a|the|your|to your|to the) )?(?:hard |sharp )?(?:left|right|straight(?: (?:on|ahead))?|back|around|north|south|east|west)(?: turn)?"
const go = '(?:turn|take|go|head|ride|drive|move|make|keep|come|continue)'
const toward = '(?:to|towards?|for|at)(?: the)? '
const move = new RegExp(`^(?:(?:${go} )?${way}(?: ${toward}(.+))?|(?:${go}(?: back| over)?|meet me) ${toward}(.+))$`)
const padding = /^(?:the|a|big|little|sign|shop|stall|stand|stop|entrance|gate|side|street|market|one|two|food|snack)$/

export function mock(message: string, stop: Stop, facing: Facing = stop.facing): Decision {
  const text = message.toLowerCase().replace(/’/g, "'").replace(/\bwhats\b/g, "what's").replace(/\bdont\b/g, "don't").replace(/\bgreen cross\b/g, 'cross')
    .replace(manners, ' ').replace(/[,\s]+/g, ' ').trim().replace(/[\s.!?]+$/, '')
  const order = text.replace(request, '').replace(/^make (?=(?:a|the|your) )/, 'take ')
  if (honk.test(order)) return { action: 'honk' }
  if (hold.test(order)) return { action: 'hold' }

  for (const [ask, pattern] of questions) {
    const match = pattern.exec(text)
    if (!match) continue
    // "Above your tea stall" is only about this rider if they are beside one.
    const words = match[1]?.trim() ?? ''
    const named = landmarkWords(words), here = landmarkWords(stop.facts.beside)
    if (!words || words === 'head' || named.length && named.every(w => here.includes(w)) && known(words)) return { action: 'call', ask }
    return { action: 'clarify' }
  }

  const command = move.exec(order)
  if (!command) return { action: 'clarify' }
  const place = command[1] ?? command[2]
  if (command[2]) {
    const exact = stop.edges.filter(e => e.sign.toLowerCase() === command[2])
    if (exact.length) return exact.length === 1 ? { action: 'call', to: exact[0].to } : { action: 'clarify' }
  }
  if (place && !known(place)) return { action: 'clarify' }
  // The same check that guards the live radio picks the exit. Two answers mean asking again.
  const matches = stop.edges.filter(e => legal({ action: 'call', to: e.to }, stop, facing, order))
  return matches.length === 1 ? { action: 'call', to: matches[0].to } : { action: 'clarify' }
}

function known(words: string) {
  return words.split(' ').every(word => padding.test(word) || landmarkWords(word).length > 0)
}
