import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Sound } from '../shared'

const sounds: Sound[] = ['ring', 'horn', 'step', 'bump', 'win', 'cold', 'warn']
let made: FakeContext[]

function param() {
  const p = { value: 1, set: (v: number) => { p.value = v },
    setValueAtTime: (v: number) => p.set(v), linearRampToValueAtTime: (v: number) => p.set(v),
    exponentialRampToValueAtTime: (v: number) => p.set(v), cancelScheduledValues() {} }
  return p
}
class FakeContext extends EventTarget {
  state = 'suspended'
  currentTime = 0
  sampleRate = 100
  destination = {}
  starts = 0
  gains: { gain: ReturnType<typeof param> }[] = []
  constructor() { super(); made.push(this) }
  node() {
    return { gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(),
      attack: param(), release: param(), connect: (to: unknown) => to, start: () => { this.starts++ }, stop() {} }
  }
  createGain() { const g = this.node(); this.gains.push(g); return g }
  createOscillator() { return this.node() }
  createBufferSource() { return this.node() }
  createBiquadFilter() { return this.node() }
  createDynamicsCompressor() { return this.node() }
  createWaveShaper() { return this.node() }
  createBuffer(_: number, length: number) { return { getChannelData: () => new Float32Array(length) } }
  async resume() { this.state = 'running' }
  async suspend() { this.state = 'suspended' }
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
