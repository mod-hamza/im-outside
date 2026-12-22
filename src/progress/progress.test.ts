import { describe, expect, test } from 'vitest'
import { createEngine } from '../engine'
import type { Order, Run } from '../shared'
import { orders } from '../world/orders'
import { createProgress, dailyOrder, quickOrder } from './index'
import { DAY_MS } from './orders'

const today = Date.parse('2026-12-22')
const intro = orders[0]
const pool = ['twin', 'bazaar', 'platform'].flatMap(id =>
  [0, 1, 2, 3].map(n => ({ ...intro, id: id + n, map: { ...intro.map, id, version: 1 } }))
)
const fixture = (overrides: Partial<Run> = {}): Run => ({
  ...createEngine(intro, 'quick').state,
  phase: 'won', remaining: 35, walked: 16, calls: 1, ...overrides
})

function memory() {
  const entries = new Map<string, string>()
  return {
    entries,
    getItem(key: string) { return entries.get(key) ?? null },
    setItem(key: string, value: string) { entries.set(key, value) }
  }
}

describe('order selection', () => {
  test('quick search respects a district and avoids repeating orders when possible', () => {
    expect(quickOrder(pool, 'twin', 'twin0', () => 0).id).toBe('twin1')
    expect(quickOrder(pool, undefined, 'twin0', () => 0.99).id).toBe('platform3')
    expect(quickOrder([intro], 'twin', intro.id)).toBe(intro)
  })

  test('daily rotation reaches every district before repeating, independent of array order', () => {
    const reversed = [...pool].reverse()
    const ids = new Set<string>()
    const districts: string[] = []
    for (let i = 0; i < pool.length; ++i) {
      const start = today + i * DAY_MS
      const { order, day } = dailyOrder(pool, start)
      expect(dailyOrder(reversed, start + DAY_MS - 1)).toEqual({ order, day })
      ids.add(order.id)
      districts.push(order.map.id)
      if (i >= 2) expect(new Set(districts.slice(-3)).size).toBe(3)
    }
    expect(ids.size).toBe(pool.length)
  })

  test('version changes the selection, UTC rollover leaves the previous run intact', () => {
    const round = dailyOrder(pool, today - 1)
    expect(round.day).toBe('2026-12-21')
    const updated = pool.map(o => ({ ...o, map: { ...o.map, version: 2 } }))
    expect(dailyOrder(updated, today - 1).order.id).not.toBe(round.order.id)
    expect(dailyOrder(pool, today).day).toBe('2026-12-22')
    const progress = createProgress(memory())
    progress.record(fixture({ mode: 'daily', order: round.order }), false, round.day)
    expect(progress.daily('2026-12-21').first?.orderId).toBe(round.order.id)
    expect(progress.daily('2026-12-22').first).toBeUndefined()
  })
})

describe('stamps and retries', () => {
  test('par is strict, clean delivery is independent and the clock includes call charges', () => {
    const progress = createProgress(memory())
    const par = 45 - intro.map.par
    const score = (run: Partial<Run>) => progress.record(fixture(run), false).score
    expect(score({ remaining: par })).toMatchObject({ stamps: 2, parBeaten: false, clean: true })
    expect(score({ remaining: par + 0.02 }).stamps).toBe(3)
    expect(score({ calls: 2 })).toMatchObject({ stamps: 2, clean: false, tenths: 100 })
    expect(score({ calls: 0, wrongChecks: 1 })).toMatchObject({ stamps: 2, clean: false })
    expect(score({ remaining: 1, calls: 2, wrongChecks: 1 }).missing).toHaveLength(3)
    expect(score({ remaining: 0, calls: 0 }).stamps).toBe(2)
  })

  test('loss earns zero, never writes a clear and never replaces a winning run', () => {
    const progress = createProgress(memory())
    const lost = fixture({ phase: 'lost', remaining: 0 })
    expect(progress.record(lost, false)).toMatchObject({ improved: false, score: { stamps: 0 } })
    expect(progress.best(intro.map.id)).toBeUndefined()
    const won = progress.record(fixture(), false)
    expect(progress.record(lost, false).best).toEqual(won.score)
  })

  test('ranks stamps, then elapsed tenths, then distance, separately for live and local', () => {
    const progress = createProgress(memory())
    const set = (patch: Partial<Run>, live = false) => progress.record(fixture(patch), live)
    expect(set({}).improved).toBe(true)
    expect(set({ calls: 2, remaining: 38 }).improved).toBe(false)
    expect(set({ remaining: 36, walked: 20 }).improved).toBe(true)
    expect(set({ remaining: 35.99, walked: 19 }).improved).toBe(true)
    expect(set({ remaining: 36, walked: 19 }).improved).toBe(false)
    expect(set({ remaining: 37 }, true).improved).toBe(true)
    expect(progress.best(intro.map.id, false)).toMatchObject({ tenths: 90, walked: 19 })
    expect(progress.best(intro.map.id, true)?.tenths).toBe(80)
    expect(progress.best(intro.map.id)?.tenths).toBe(80)
  })

  test('keeps first daily clear, order versions and separate live records across reloads', () => {
    const storage = memory()
    const progress = createProgress(storage)
    const day = '2026-12-22'
    const play = (remaining: number, live = false, order: Order = intro) =>
      progress.record(fixture({ order, mode: 'daily', remaining }), live, day)
    play(20)
    expect(play(30)).toMatchObject({ first: { tenths: 200 }, best: { tenths: 100 } })
    expect(play(25, true).first?.tenths).toBe(150)
    const revised = { ...intro, map: { ...intro.map, version: intro.map.version + 1 } }
    expect(play(15, false, revised).first?.tenths).toBe(250)
    const loaded = createProgress(storage)
    expect(loaded.best(intro.map.id)).toBeUndefined()
    expect(loaded.daily(day)).toMatchObject({ first: { tenths: 200 }, best: { tenths: 100 } })
    expect(loaded.daily(day, true).best?.tenths).toBe(150)
    expect(loaded.streak(today)).toBe(1)
  })

  test('streak outlives detailed history, handles late finishes, expires after a missed day', () => {
    const progress = createProgress(memory())
    for (const i of [0, 1, 2, 3, 4, 5, 6, 8, 7]) {
      const { order, day } = dailyOrder(pool, today + i * DAY_MS)
      progress.record(fixture({ order, mode: 'daily' }), false, day)
    }
    expect(progress.daily('2026-12-22').first).toBeUndefined()
    expect(progress.streak(today + 8 * DAY_MS)).toBe(9)
    expect(progress.streak(today + 9 * DAY_MS)).toBe(9)
    expect(progress.streak(today + 10 * DAY_MS)).toBe(0)
  })
})

describe('safe local progress', () => {
  test('round-trips preferences and scores without storing run content', () => {
    const storage = memory()
    const progress = createProgress(storage)
    progress.setPreferences({ sound: false, reducedMotion: true })
    progress.record(fixture(), false)
    expect(storage.entries.size).toBe(1)
    const raw = [...storage.entries.values()][0]
    expect(raw).not.toContain(intro.opening)
    expect(raw).not.toMatch(/trail|facts|grid|transcript|message|audio/i)
    const loaded = createProgress(storage)
    expect(loaded.preferences).toEqual({ sound: false, reducedMotion: true })
    expect(loaded.best(intro.map.id)?.stamps).toBe(3)
  })

  test('malformed data, disabled reads and exhausted quota leave in-memory retries available', () => {
    const denied = () => { throw new Error('denied') }
    const malformed = JSON.stringify({ preferences: { sound: true, reducedMotion: false },
      bests: [{ stamps: 99 }], firsts: [], days: [] })
    for (const getItem of [denied, () => 'oops', () => malformed, () => null]) {
      const progress = createProgress({ getItem, setItem: denied })
      expect(progress.best(intro.map.id)).toBeUndefined()
      progress.record(fixture(), false)
      expect(progress.best(intro.map.id)?.stamps).toBe(3)
    }
  })
})

test('a map update keeps history without displaying old records on the new course',()=>{
  const store=memory(), old=createProgress(store)
  const day='2026-12-22'
  const previous={...intro,map:{...intro.map,version:intro.map.version-1}}
  old.record(fixture({order:previous}),false)
  old.record(fixture({order:previous,mode:'daily'}),false,day)
  const current=createProgress(store)
  expect(current.best(intro.map.id,undefined,intro.map.version)).toBeUndefined()
  expect(current.daily(day,undefined,intro).first).toBeUndefined()
  expect(current.daily(day,undefined,previous).best?.tenths).toBe(50)
  expect(current.streak(today)).toBe(1)
  current.record(fixture({remaining:30}),false)
  current.record(fixture({mode:'daily',remaining:30}),false,day)
  expect(current.best(intro.map.id,undefined,intro.map.version)?.tenths).toBe(150)
  expect(current.daily(day,undefined,intro).first?.tenths).toBe(100)
  expect(current.daily(day,undefined,orders[1]).best).toBeUndefined()
  expect(current.streak(today)).toBe(1)
})
