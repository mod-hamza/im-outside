import type { Order, Run } from '../shared'
import { DAY_MS, utcDay } from './orders'
import { present, rank, summarize, type Summary } from './score'

export { dailyOrder, quickOrder } from './orders'
export type { Score } from './score'

type Preferences = { sound: boolean; reducedMotion: boolean }
type Store = Pick<Storage, 'getItem' | 'setItem'>
type Save = {
  preferences: Preferences
  bests: Summary[]
  firsts: Summary[]
  days: number[]
}

const KEY = 'im-outside.progress.v1'
const dayIndex = (day: string) => Date.parse(day) / DAY_MS
const validDay = (day: string) => typeof day === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(dayIndex(day)) && utcDay(Date.parse(day)) === day
const validId = (id: string) => typeof id === 'string' && /^[\w.-]{1,80}$/.test(id)
const count = (n: number) => Number.isSafeInteger(n) && n >= 0

function validClear(s: Summary) {
  // Only the 13 summary fields below may survive a save round trip.
  if (!s || typeof s !== 'object' || Object.keys(s).length !== 13) return false
  const daily = s.mode === 'daily'
  return (daily ? validDay(s.day) : s.mode === 'quick' && s.day === '') &&
    validId(s.mapId) && validId(s.orderId) && count(s.version) &&
    typeof s.live === 'boolean' && typeof s.parBeaten === 'boolean' &&
    Number.isFinite(s.par) && s.par > 0 && count(s.tenths) && s.tenths <= (daily ? 400 : 450) &&
    Number.isFinite(s.walked) && s.walked >= 0 && count(s.calls) && count(s.wrongChecks) &&
    s.stamps === 1 + Number(s.parBeaten) + Number(s.calls <= 1 && !s.wrongChecks)
}

function load(raw: string): Save {
  const { preferences, bests, firsts, days } = JSON.parse(raw) as Save
  if (typeof preferences?.sound !== 'boolean' || typeof preferences.reducedMotion !== 'boolean' ||
      !Array.isArray(bests) || !bests.every(validClear) ||
      !Array.isArray(firsts) || !firsts.every(s => validClear(s) && s.mode === 'daily') ||
      !Array.isArray(days) || !days.every(Number.isSafeInteger)) throw new Error('Invalid progress')
  return {
    preferences: { sound: preferences.sound, reducedMotion: preferences.reducedMotion },
    bests, firsts, days
  }
}

export function createProgress(storage?: Store) {
  let data: Save = {
    preferences: { sound: true, reducedMotion: false }, bests: [], firsts: [], days: []
  }
  try {
    storage ??= globalThis.localStorage
    const raw = storage?.getItem(KEY)
    if (raw != null) data = load(raw)
  } catch {
    storage = undefined
  }

  function save() {
    try {
      storage?.setItem(KEY, JSON.stringify(data))
    } catch {
      // Denied storage or quota must never interrupt retries.
      storage = undefined
    }
  }

  function record(run: Run, live: boolean, day = utcDay(Date.now())) {
    const result = summarize(run, live, day)
    const matches = (s: Summary) => s.mode === result.mode && s.day === result.day &&
      s.live === live && s.version === result.version && s.orderId === result.orderId &&
      s.mapId === result.mapId
    let best = data.bests.find(matches)
    let first = data.firsts.find(matches)
    const improved = validClear(result) && (!best || rank(result, best) < 0)
    if (improved) {
      data.bests = data.bests.filter(s => !matches(s))
      best = result
      data.bests.push(best)
      if (run.mode === 'daily' && !first) {
        first = result
        data.firsts.push(first)
        const index = dayIndex(day)
        if (!data.days.includes(index)) data.days.push(index)
        // Keep one integer per clear date for long streaks, seven days of detailed results.
        const cutoff = data.days.reduce((last, d) => Math.max(last, d), index) - 6
        data.firsts = data.firsts.filter(s => dayIndex(s.day) >= cutoff)
        data.bests = data.bests.filter(s => s.mode === 'quick' || dayIndex(s.day) >= cutoff)
      }
      save()
    }
    return { score: present(result), improved, best: best && present(best), first: first && present(first) }
  }

  return {
    record,
    get preferences() { return { ...data.preferences } },
    setPreferences({ sound, reducedMotion }: Partial<Preferences>) {
      if (sound !== undefined) data.preferences.sound = sound
      if (reducedMotion !== undefined) data.preferences.reducedMotion = reducedMotion
      save()
    },
    stamps(order:Order) {
      return data.bests.filter(s=>s.mode==='quick' && s.mapId===order.map.id &&
        s.orderId===order.id && s.version===order.map.version).reduce((best,s)=>Math.max(best,s.stamps),0)
    },
    best(mapId: string, live?: boolean, version?: number) {
      const best = data.bests.filter(s => s.mode === 'quick' && s.mapId === mapId &&
        (version === undefined || s.version === version) && (live === undefined || s.live === live)).sort(rank).at(0)
      return best && present(best)
    },
    daily(day: string, live?: boolean, order?: Order) {
      const matches = (s: Summary) => s.day === day && s.mode === 'daily' &&
        (!order || (s.mapId === order.map.id && s.orderId === order.id && s.version === order.map.version)) &&
        (live === undefined || s.live === live)
      const first = data.firsts.find(matches)
      const best = data.bests.filter(matches).sort(rank).at(0)
      return { first: first && present(first), best: best && present(best) }
    },
    streak(nowMs = Date.now()) {
      const days = new Set(data.days)
      let end = Math.floor(nowMs / DAY_MS)
      if (!days.has(end)) end--
      let length = 0
      while (days.has(end - length)) length++
      return length
    }
  }
}
