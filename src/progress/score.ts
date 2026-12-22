import type { Mode, Run } from '../shared'

export interface Summary {
  orderId: string
  mapId: string
  version: number
  mode: Mode
  day: string
  live: boolean
  tenths: number
  walked: number
  calls: number
  wrongChecks: number
  par: number
  parBeaten: boolean
  stamps: number
}

export interface Score extends Summary {
  clean: boolean
  missing: string[]
}

export function summarize(run: Run, live: boolean, day: string): Summary {
  const { order, mode, remaining, calls, walked, wrongChecks } = run
  const { version, par } = order.map
  const won = run.phase === 'won'
  // The engine has already deducted call fees. Compare before rounding for display.
  const limit = mode === 'daily' ? 40 : 45
  const elapsed = Math.max(0, Math.min(limit, limit - remaining))
  const parBeaten = won && elapsed + 1e-8 < par
  const stamps = won ? 1 + Number(parBeaten) + Number(calls <= 1 && !wrongChecks) : 0
  return {
    orderId: order.id, mapId: order.map.id, version, mode, day: mode === 'daily' ? day : '',
    live, tenths: Math.round(elapsed * 10), walked, calls, wrongChecks, par, parBeaten, stamps
  }
}

export function present(result: Summary): Score {
  const missing: string[] = []
  if (!result.stamps) {
    missing.push('Meet the rider before the food gets cold.')
  } else {
    if (!result.parBeaten) missing.push(`Finish in under ${result.par} seconds.`)
    if (result.calls > 1) missing.push('Use at most one call.')
    if (result.wrongChecks) missing.push('Avoid checking empty curbs.')
  }
  return { ...result, clean: !!result.stamps && result.calls <= 1 && !result.wrongChecks, missing }
}

export function rank(a: Summary, b: Summary) {
  return b.stamps - a.stamps || a.tenths - b.tenths || a.walked - b.walked
}
