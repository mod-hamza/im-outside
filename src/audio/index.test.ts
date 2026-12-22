import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Sound } from '../shared'

const sounds: Sound[] = ['ring', 'horn', 'step', 'bump', 'win', 'cold', 'warn']
let made: FakeContext[]

function param() {
  const p = { value: 1, set: (v: number) => { p.value = v },
    setValueAtTime: (v: number) => p.set(v), linearRampToValueAtTime: (v: number) => p.set(v),
    exponentialRampToValueAtTime(v: number) { if (!v) throw new RangeError('zero'); p.set(v) }, setTargetAtTime: (v: number) => p.set(v), cancelScheduledValues() {} }
  return p
}
class FakeContext extends EventTarget {
  state = 'suspended'
  sent: number[] = []
  currentTime = 0
  sampleRate = 100
  destination: Record<string, unknown> = { maxChannelCount: 2 }
  starts = 0
  made = 0
  stops: number[] = []
  pans: { pan: ReturnType<typeof param> }[] = []
  gains: { gain: ReturnType<typeof param> }[] = []
  constructor() { super(); made.push(this) }
  node() {
    this.made++
    return { pan: param(), disconnect() {}, onended: null, gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(),
      attack: param(), release: param(), connect: (to: unknown, _from?: number, channel?: number) => { if (channel !== undefined) this.sent.push(channel); return to }, start: () => { this.starts++ }, stop: (at: number) => { this.stops.push(at) } }
  }
  createGain() { const g = this.node(); this.gains.push(g); return g }
  createStereoPanner() { const p = this.node(); this.pans.push(p); return p }
  createOscillator() { return this.node() }
  createBufferSource() { return this.node() }
  createBiquadFilter() { return this.node() }
  createDynamicsCompressor() { return this.node() }
  createWaveShaper() { return this.node() }
  createBuffer(_: number, length: number) { return { getChannelData: () => new Float32Array(length) } }
  async resume() { this.state = 'running' }
  async suspend() { this.state = 'suspended' }
}
// Browsers without HRTF ignore the assignment, as here when ears is false
const panners = (ears: boolean) => class extends FakeContext {
  spots: { positionX: ReturnType<typeof param>; positionZ: ReturnType<typeof param> }[] = []
  createPanner() {
    const p = { ...this.node(), positionX: param(), positionZ: param() }
    if (!ears) Object.defineProperty(p, 'panningModel', { get: () => 'equalpower', set() {} })
    this.spots.push(p)
    return p
  }
}
class Surround extends panners(true) {
  destination = { maxChannelCount: 8 }
  createChannelMerger() { return this.node() }
}
const settle = () => vi.advanceTimersByTimeAsync(0)
const tap = async () => { window.dispatchEvent(new Event('pointerdown')); await settle() }
function browser() {
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
  vi.stubGlobal('AudioContext', FakeContext)
}

beforeEach(() => { made = []; vi.resetModules(); vi.useFakeTimers() })
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

test('is silent and safe without a window or audio support', async () => {
  let audio = await import('./index')
  for (const s of sounds) expect(() => { audio.mute(true); audio.mute(false); audio.play(s) }).not.toThrow()
  browser()
  vi.stubGlobal('AudioContext', undefined)
  vi.resetModules()
  audio = await import('./index')
  await tap()
  for (const s of sounds) expect(() => { audio.play(s); audio.mute(true); audio.mute(false) }).not.toThrow()
})

test('every sound schedules something on one shared context', async () => {
  browser()
  const { play } = await import('./index')
  expect(made).toHaveLength(0)
  await tap()
  for (const s of sounds) {
    const before = made[0].starts
    play(s)
    expect(made[0].starts, s).toBeGreaterThan(before)
  }
  expect(made).toHaveLength(1)
})

test('unlocking plays the cue from that gesture and drops stale ones', async () => {
  browser()
  const { play } = await import('./index')
  play('win')
  vi.advanceTimersByTime(1000)
  window.dispatchEvent(new Event('pointerdown'))
  play('step')
  await settle()
  expect(made[0].starts).toBe(2) // one step is a noise and a tone
})

test('mute drives the master gain to zero and back', async () => {
  browser()
  const { play, mute } = await import('./index')
  await tap()
  const { gain } = made[0].gains[0]
  play('horn')
  mute(true)
  expect(gain.value).toBe(0)
  const before = made[0].starts
  play('horn')
  expect(made[0].starts).toBe(before)
  mute(false)
  expect(gain.value).toBeGreaterThan(0)
})

test('sleeps while the page is hidden', async () => {
  browser()
  await import('./index')
  await tap()
  Object.assign(document, { hidden: true })
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
  expect(made[0].state).toBe('suspended')
  Object.assign(document, { hidden: false })
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
  expect(made[0].state).toBe('running')
})

test('the horn leans towards the rider in a few broad steps', async () => {
  browser()
  const { hornFrom } = await import('./index')
  await tap()
  const pan = (dx: number, dy: number) => { made[0].pans = []; hornFrom(dx, dy, true); return made[0].pans[0].pan.value }
  expect(pan(0, -9)).toBe(0)
  expect(pan(0, 9)).toBe(0)
  expect(pan(9, 1)).toBeGreaterThan(pan(5, 9))
  expect(pan(5, 9)).toBeGreaterThan(0)
  expect(pan(-9, 1)).toBe(-pan(9, 1))
  const steps = new Set(Array.from({ length: 360 }, (_, i) => pan(9 * Math.cos(i * Math.PI / 180), 9 * Math.sin(i * Math.PI / 180))))
  expect([...steps].filter(s => s !== 0)).toHaveLength(4)
  const before = made[0].starts
  hornFrom(0, 0, false)
  expect(made[0].starts - before).toBe(8) // the whole cue, even on top of the rider
})

test('the scooter reuses its nodes, then lets go on null or silence', async () => {
  browser()
  const { scooter, mute } = await import('./index')
  await tap()
  const ctx = made[0], state = { dx: 4, dy: 2, blocked: false }
  scooter(state)
  const nodes = ctx.made
  for (let i = 1; i <= 600; i++) { ctx.currentTime = i / 60; scooter({ ...state, dx: 4 - i / 60 }) }
  expect(ctx.made).toBe(nodes)
  expect(ctx.stops.at(-1)! - ctx.currentTime).toBeLessThan(0.7) // booked in case the calls stop
  scooter(null)
  const booked = ctx.stops.length
  expect(ctx.stops.at(-1)! - ctx.currentTime).toBeLessThan(0.4)
  scooter(null)
  expect(ctx.stops).toHaveLength(booked)
  ctx.currentTime += 1
  scooter(state)
  expect(ctx.made).toBeGreaterThan(nodes)
  const again = ctx.made
  mute(true)
  ctx.currentTime += 1
  scooter(state)
  expect(ctx.made).toBe(again)
})

test('hearing never throws without audio, panning or sensible numbers', async () => {
  const states = [0, 3, NaN, Infinity].map(dx => ({ dx, dy: 0, blocked: true }))
  const all = ({ hornFrom, scooter }: typeof import('./index')) => {
    for (const s of [...states, null]) expect(() => { if (s) hornFrom(s.dx, s.dy, s.blocked); scooter(s) }).not.toThrow()
  }
  all(await import('./index'))
  browser()
  vi.stubGlobal('AudioContext', class extends FakeContext { constructor() { super(); Object.assign(this, { createStereoPanner: undefined }) } })
  vi.resetModules()
  const audio = await import('./index')
  await tap()
  all(audio)
  expect(made[0].starts).toBeGreaterThan(0)
})

test('names the sound path really in use', async () => {
  expect((await import('./index')).audioMode()).toBe('Off')
  const cases: [unknown, string][] = [[undefined, 'Off'], [FakeContext, 'Stereo'], [panners(false), 'Stereo'], [panners(true), 'Headphones'], [Surround, '5.1'],
    [class extends panners(true) { destination = Object.defineProperty({ maxChannelCount: 6 }, 'channelCount', { set() { throw new Error('refused') } }) }, 'Headphones']]
  for (const [kind, mode] of cases) {
    browser()
    vi.stubGlobal('AudioContext', kind)
    vi.resetModules()
    const { audioMode, hornFrom, scooter } = await import('./index')
    expect(audioMode()).toBe('Off')
    await tap()
    expect(audioMode()).toBe(mode)
    expect(() => { hornFrom(3, 3, true); scooter({ dx: 3, dy: 3, blocked: true }) }).not.toThrow()
  }
})

test('headphones put positive y behind the listener, and old browsers still get a position', async () => {
  browser()
  const Ears = panners(true)
  vi.stubGlobal('AudioContext', Ears)
  let { hornFrom } = await import('./index')
  await tap()
  const ctx = made[0] as InstanceType<typeof Ears>
  const z = (dx: number, dy: number) => { ctx.spots = []; hornFrom(dx, dy, false); return ctx.spots[0].positionZ.value }
  expect(z(0, -8)).toBeCloseTo(-1)
  expect(z(0, 8)).toBeCloseTo(1)
  expect(z(8, 1)).toBeCloseTo(0)
  const old: number[][] = []
  vi.stubGlobal('AudioContext', class extends FakeContext { createPanner() { return { ...this.node(), setPosition: (...at: number[]) => old.push(at) } } })
  vi.resetModules();
  ({ hornFrom } = await import('./index'))
  await tap()
  hornFrom(8, 0, false)
  expect(old[0][0]).toBeCloseTo(1)
})

test('5.1 opens six channels and never feeds the subwoofer', async () => {
  browser()
  vi.stubGlobal('AudioContext', Surround)
  const { hornFrom } = await import('./index')
  await tap()
  hornFrom(3, 3, false)
  expect(made[0].destination).toMatchObject({ channelCount: 6, channelCountMode: 'explicit', channelInterpretation: 'discrete' })
  expect([...new Set(made[0].sent)].sort()).toEqual([0, 1, 2, 4, 5])
})
