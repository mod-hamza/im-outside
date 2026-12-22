import type { Sound } from '../shared'

type Mode = 'Headphones' | 'Stereo' | '5.1'
type Rig = { ctx: AudioContext; mode: Mode; bus: AudioNode; wide?: AudioNode; master: GainNode; hiss: AudioBuffer }
type Aim = { pan: number; turn: number } // pan for two channels; turn in degrees, 0 ahead, 90 right, 180 behind
type Spot = { into: AudioNode; move(aim: Aim, now: number): void }
type Tone = { at: number; hz: number; to?: number; long: number; vol: number; type?: OscillatorType; soft?: number; hold?: number; out?: AudioNode }
type Honk = { vol: number; dull: number; late: number; slap: number; out: AudioNode; back?: AudioNode }
type Putter = { level: AudioParam; dull: AudioParam; spot: Spot; end: AudioNode; engine: AudioScheduledSourceNode[]; until: number; leaving: boolean }
type Noise = { at: number; hz: number; to?: number; long: number; vol: number; q?: number; soft?: number }

const LEVEL = 0.9
const PUTTER = 0.2 // about 14 dB under the horn at any distance
const BEHIND = 0.6 // brightness kept behind the listener, where the ear model alone is vague
const SURROUND = 1.6 // makes up for the compressor the six-channel route skips
// Channel and angle of each speaker, clockwise from the centre one. Channel 3 is the subwoofer: never used.
const RING = [[2, 0], [1, 30], [5, 110], [4, 250], [0, 330]]
const FRESH = 300 // ms a cue may wait for the context to wake before it is stale
let rig: Rig | null = null
let muted = false
let waiting: { sound: Sound; since: number; cue: (r: Rig, t: number) => void }[] = []
let putter: Putter | null = null

const hidden = () => typeof document !== 'undefined' && document.hidden

function build(): Rig | null {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null
  const ctx = new AudioContext(), mode = pick(ctx)
  const squash = ctx.createDynamicsCompressor()
  squash.threshold.value = -9
  squash.knee.value = 6
  squash.ratio.value = 14
  squash.attack.value = 0.002
  squash.release.value = 0.12
  // Hard ceiling: linear up to 0.6, then bends towards 0.95 whatever piles up
  const ceiling = ctx.createWaveShaper()
  ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => {
    const x = i / 512 - 1, a = Math.abs(x)
    return Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35))
  })
  const master = ctx.createGain()
  master.gain.value = muted ? 0 : LEVEL
  let wide: AudioNode | undefined
  if (mode === '5.1') {
    // The compressor stops at two channels, so placed sounds join after it. The ceiling guards each speaker on its own.
    squash.channelCountMode = 'explicit' // a mono cue still fills left and right
    for (const n of [ceiling, master]) { n.channelCount = 6; n.channelCountMode = 'explicit'; n.channelInterpretation = 'discrete' }
    wide = ctx.createChannelMerger(6)
    wide.connect(ceiling)
  }
  squash.connect(ceiling).connect(master).connect(ctx.destination)
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = hiss.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  ctx.addEventListener('statechange', flush)
  return { ctx, mode, bus: squash, wide, master, hiss }
}

function pick(ctx: AudioContext): Mode {
  const out = ctx.destination
  if (out.maxChannelCount >= 6) try {
    out.channelCount = 6
    out.channelCountMode = 'explicit'
    out.channelInterpretation = 'discrete'
    return '5.1'
  } catch { /* The device said six but will not open them */ }
  const { createPanner, createStereoPanner }: Partial<AudioContext> = ctx
  if (!createPanner || !createStereoPanner) return 'Stereo'
  const ear = ctx.createPanner()
  ear.panningModel = 'HRTF' // Also makes the browser fetch its ear model well before the first horn
  return ear.panningModel === 'HRTF' ? 'Headphones' : 'Stereo'
}

function shape(r: Rig, at: number, long: number, vol: number, soft = 0.004, hold = 0) {
  const g = r.ctx.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(vol, at + soft)
  if (hold) g.gain.setValueAtTime(vol, at + soft + hold)
  g.gain.exponentialRampToValueAtTime(vol / 1000, at + long)
  return g
}

function tone(r: Rig, { at, hz, to, long, vol, type = 'triangle', soft, hold, out = r.bus }: Tone) {
  const o = r.ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(hz, at)
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + long)
  o.connect(shape(r, at, long, vol, soft, hold)).connect(out)
  o.start(at)
  o.stop(at + long)
}

function noise(r: Rig, { at, hz, to, long, vol, q = 1, soft }: Noise) {
  const n = r.ctx.createBufferSource(), f = r.ctx.createBiquadFilter()
  n.buffer = r.hiss
  f.type = 'bandpass'
  f.Q.value = q
  f.frequency.setValueAtTime(hz, at)
  if (to) f.frequency.exponentialRampToValueAtTime(to, at + long)
  n.connect(f).connect(shape(r, at, long, vol, soft)).connect(r.bus)
  n.start(at, Math.random() * 0.4)
  n.stop(at + long)
}

function beep(r: Rig, at: number, long: number, vol: number, muffle: number, out: AudioNode) {
  const wall = r.ctx.createBiquadFilter()
  wall.type = 'lowpass'
  wall.frequency.value = muffle
  wall.Q.value = 2.5
  wall.connect(out)
  const reed = { at, long, soft: 0.012, hold: long * 0.7, out: wall }
  tone(r, { ...reed, hz: 415, to: 405, vol, type: 'sawtooth' })
  tone(r, { ...reed, hz: 522, to: 512, vol: vol * 0.7, type: 'square' })
}

// Meep-meep, then a duller slap back off the far side of the street
function meep(r: Rig, t: number, { vol, dull, late, slap, out, back = out }: Honk) {
  for (const [at, long] of [[0, 0.15], [0.21, 0.32]]) {
    beep(r, t + at, long, vol, dull, out)
    beep(r, t + at + late, long, slap, Math.max(450, dull * 7 / 15), back)
  }
}

// Five broad sides, and ahead or behind for the inner three, so the sound never becomes an arrow.
// The outer two begin where the caption says left or right.
function aim(dx: number, dy: number, inward = 1): Aim {
  const lean = dx / Math.max(0.5, Math.hypot(dx, dy)), a = Math.abs(lean)
  const step = a < 0.383 ? 0 : a < 0.707 ? 0.45 : 0.7, wide = step * inward
  const off = wide <= 0.45 ? wide * 78 : 35 + (wide - 0.45) * 220, sign = lean < 0 ? -1 : 1
  return { pan: sign * wide, turn: sign * (dy > 0 && step < 0.7 ? 180 - off : off) }
}

// Share of a sound for each speaker in RING: the two either side of it lead
function speakers(turn: number) {
  const out = RING.map(() => 0)
  RING.forEach(([, from], i) => {
    const next = (i + 1) % RING.length, t = (turn - from + 720) % 360 / ((RING[next][1] - from + 360) % 360)
    if (t < 1) { out[i] = Math.cos(t * Math.PI / 2); out[next] = Math.sin(t * Math.PI / 2) }
  })
  // Some devices claim six speakers and play two. A quiet copy in front left and right keeps the horn audible there.
  const side = Math.sin(turn * Math.PI / 180)
  RING.forEach(([channel], i) => {
    if (channel < 2) out[i] = Math.max(out[i], (channel ? side : -side) > -0.1 ? 0.35 : 0.1)
  })
  return out
}

// One place in the street. Everything sent into it is heard from there.
function spot(r: Rig, first: Aim): Spot {
  const { ctx } = r, glide = (p: AudioParam, to: number, now: number) => p.setTargetAtTime(to, now, 0.12)
  if (r.wide) {
    const into = ctx.createGain(), start = speakers(first.turn)
    const gains = RING.map(([channel], i) => {
      const g = ctx.createGain()
      g.gain.value = start[i]
      into.connect(g)
      g.connect(r.wide!, 0, channel)
      return g.gain
    })
    return { into, move({ turn }, now) { speakers(turn).forEach((v, i) => glide(gains[i], v, now)) } }
  }
  if (!ctx.createStereoPanner) return { into: r.bus, move() {} } // Old phones keep the distance cues
  const lean = ctx.createStereoPanner(), press = r.mode === 'Headphones' ? 1.15 : 1
  lean.pan.value = first.pan * press
  lean.connect(r.bus)
  if (r.mode === 'Stereo') return { into: lean, move({ pan }, now) { glide(lean.pan, pan, now) } }
  // The ear model alone barely separates left from right at horn pitch, so the plain pan stays on after it
  const ear = ctx.createPanner(), at = ({ turn }: Aim) => [Math.sin(turn * Math.PI / 180), -Math.cos(turn * Math.PI / 180)]
  const [x, z] = at(first)
  ear.panningModel = 'HRTF'
  ear.rolloffFactor = 0 // Distance is ours
  if (ear.positionX) { ear.positionX.value = x; ear.positionZ.value = z } else ear.setPosition(x, 0, z)
  ear.connect(lean)
  return { into: ear, move(to, now) {
    const [x, z] = at(to)
    if (ear.positionX) { glide(ear.positionX, x, now); glide(ear.positionZ, z, now) } else ear.setPosition(x, 0, z)
    glide(lean.pan, to.pan * press, now)
  } }
}

const dim = (r: Rig, { turn }: Aim) => r.mode === 'Headphones' && Math.abs(turn) > 90 ? BEHIND : 1

// Measured so that a direction never passes for a distance: the ear model is up to 4 dB louder from some sides than from others
function even(r: Rig, { turn }: Aim) {
  if (r.mode !== 'Headphones') return r.wide ? SURROUND : 1
  const a = Math.abs(turn)
  return a < 20 ? 0.81 : a < 60 ? 0.74 : a < 120 ? 0.9 : a < 160 ? 0.65 : 0.76
}


const cues: Record<Sound, (r: Rig, t: number) => void> = {
  // Two bursts of a clapper swinging between two small bells
  ring(r, t) {
    for (const burst of [0, 0.52]) for (let i = 0; i < 9; i++) {
      const at = t + burst + i * 0.042, hz = i % 2 ? 1480 : 1175
      tone(r, { at, hz, long: i === 8 ? 0.16 : 0.08, vol: 0.27 })
      tone(r, { at, hz: hz * 2.7, long: 0.04, vol: 0.035, type: 'sine' })
    }
  },
  horn(r, t) { meep(r, t, { vol: 0.42, dull: 1500, late: 0.17, slap: 0.06, out: r.bus }) },
  step(r, t) {
    const lean = 0.85 + Math.random() * 0.3
    noise(r, { at: t, hz: 620 * lean, to: 380 * lean, long: 0.06, vol: 0.4, soft: 0.006 })
    tone(r, { at: t, hz: 150 * lean, to: 90, long: 0.05, vol: 0.13, type: 'sine' })
  },
  bump(r, t) {
    tone(r, { at: t, hz: 190, to: 62, long: 0.2, vol: 0.75 })
    noise(r, { at: t, hz: 420, to: 160, long: 0.11, vol: 1.1, q: 0.7, soft: 0.002 })
  },
  // Counter bell, with the paper bag rustling open under it
  win(r, t) {
    [392, 523.3, 659.3, 784, 1046.5].forEach((hz, i) => {
      const at = t + i * 0.105, long = i === 4 ? 0.95 : 0.5
      tone(r, { at, hz, long, vol: 0.2 })
      tone(r, { at, hz: hz * 2.76, long: long * 0.35, vol: 0.05, type: 'sine' })
    })
    tone(r, { at: t + 0.42, hz: 261.6, long: 0.9, vol: 0.16, soft: 0.02 })
    for (const at of [0.03, 0.12, 0.17, 0.3]) noise(r, { at: t + at, hz: 3400, long: 0.07, vol: 0.07, soft: 0.01 })
  },
  // Three sagging notes while the steam runs out
  cold(r, t) {
    [440, 370, 293.7].forEach((hz, i) => {
      const long = i === 2 ? 0.75 : 0.36
      tone(r, { at: t + i * 0.27, hz, to: hz * (i === 2 ? 0.84 : 0.96), long, vol: 0.23, soft: 0.03, hold: long * 0.35 })
    })
    noise(r, { at: t, hz: 2600, to: 420, long: 1.2, vol: 0.13, q: 1.6, soft: 0.08 })
  },
  warn(r, t) {
    [1568, 1245].forEach((hz, i) => {
      tone(r, { at: t + i * 0.13, hz, long: 0.09, vol: 0.36, soft: 0.002 })
      noise(r, { at: t + i * 0.13, hz: 2400, long: 0.025, vol: 0.35, soft: 0.001 })
    })
  }
}

function flush() {
  if (!rig || rig.ctx.state !== 'running') return
  const now = performance.now(), due = waiting.filter(w => now - w.since < FRESH)
  waiting = []
  for (const w of due) w.cue(rig, rig.ctx.currentTime + 0.005)
}

function wake() {
  if (hidden()) return
  try {
    rig ??= build()
    if (rig && rig.ctx.state !== 'running') rig.ctx.resume().then(flush, () => {})
  } catch { /* No audio on this device: the game plays on silently */ }
}

function queue(sound: Sound, cue = cues[sound]) {
  if (muted || hidden() || typeof window === 'undefined') return
  try {
    if (!rig && navigator.userActivation?.hasBeenActive) wake()
    const since = performance.now()
    waiting = waiting.filter(w => since - w.since < FRESH && w.sound !== sound)
    waiting.push({ sound, since, cue })
    flush()
  } catch { waiting = [] }
}

export function play(sound: Sound): void { queue(sound) }

/**
 * The horn as heard from the listener. Offsets are in tiles, relative to the camera: x positive is right,
 * y positive is BEHIND the listener. blocked = no clear line to the rider.
 */
export function hornFrom(dx: number, dy: number, blocked: boolean): void {
  const far = Math.hypot(dx, dy)
  if (!Number.isFinite(far)) return play('horn')
  // The steps at 5 and 12 tiles match the caption: very close, nearby, far off
  const [vol, dull] = far < 5 ? [0.5 - far * 0.008, 5000] : far <= 12 ? [0.17 - (far - 5) * 0.004, 1500]
    : [Math.max(0.05, 0.07 - (far - 12) * 0.0015), 850]
  queue('horn', (r, t) => {
    const to = aim(dx, dy), loud = vol * even(r, to), wall = Math.max(r.mode === 'Headphones' ? 700 : 550, dull * 0.4)
    meep(r, t, { vol: loud, dull: (blocked ? wall : dull) * dim(r, to), late: 0.1 + Math.min(far, 30) * 0.008,
      slap: loud * Math.min(0.6, 0.01 + far * 0.025), out: spot(r, to).into, back: spot(r, aim(dx, dy, 0.5)).into })
  })
}

// Exhaust hiss and a low reed, both chopped 27 times a second by the same slow saw
function kick(r: Rig, to: Aim): Putter {
  const { ctx } = r, chop = ctx.createOscillator(), reed = ctx.createOscillator(), hiss = ctx.createBufferSource()
  const band = ctx.createBiquadFilter(), body = ctx.createGain(), puff = ctx.createGain()
  const wall = ctx.createBiquadFilter(), level = ctx.createGain(), place = spot(r, to)
  chop.type = reed.type = 'sawtooth'
  chop.frequency.value = 27
  reed.frequency.value = 81
  body.gain.value = 0.3
  hiss.buffer = r.hiss
  hiss.loop = true
  band.type = 'bandpass'
  band.frequency.value = 750
  band.Q.value = 0.8
  wall.type = 'lowpass'
  level.gain.value = 0
  chop.connect(puff.gain)
  reed.connect(body).connect(puff)
  hiss.connect(band).connect(puff)
  puff.connect(wall).connect(level).connect(place.into)
  const engine = [chop, reed, hiss]
  const made: Putter = { level: level.gain, dull: wall.frequency, spot: place, end: level, engine, until: Infinity, leaving: false }
  hiss.onended = () => { level.disconnect(); if (putter === made) putter = null }
  for (const e of engine) e.start()
  return made
}

// Fades from `at` and books the end of every source, so silence never needs a timer
function leave(p: Putter, at: number) {
  p.level.setTargetAtTime(0, at, 0.05)
  p.until = at + 0.35
  for (const e of p.engine) e.stop(p.until)
}

/**
 * The scooter as heard from the listener, with the same camera-relative offsets as hornFrom: y positive is BEHIND.
 * Call every frame while it drives, then null. Fades out by itself if the calls stop.
 */
export function scooter(state: { dx: number; dy: number; blocked: boolean } | null): void {
  try {
    const far = state ? Math.hypot(state.dx, state.dy) : NaN
    if (!state || !Number.isFinite(far) || muted || hidden()) {
      if (!rig || !putter || putter.leaving) return
      const now = rig.ctx.currentTime
      putter.leaving = true
      putter.level.cancelScheduledValues(now)
      leave(putter, now)
      return
    }
    if (!rig && typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive) wake()
    if (!rig || rig.ctx.state !== 'running') return
    const now = rig.ctx.currentTime, to = aim(state.dx, state.dy), near = 1 / (1 + (far / 7) ** 1.3)
    const dull = (350 + 3200 * near) * (state.blocked ? 0.6 : 1) * dim(rig, to)
    if (putter && putter.until <= now) putter = null
    if (!putter) {
      putter = kick(rig, to)
      putter.dull.value = dull
    }
    const p = putter
    p.leaving = false
    p.level.cancelScheduledValues(now)
    p.level.setTargetAtTime(PUTTER * even(rig, to) * near * (state.blocked ? 0.75 : 1), now, 0.08)
    p.dull.setTargetAtTime(dull, now, 0.1)
    p.spot.move(to, now)
    leave(p, now + 0.25)
  } catch { /* The caption and ripple still show the way */ }
}

/**
 * What is really in use: '5.1' for a six-channel output, 'Headphones' for the ear model tuned for headphones, 'Stereo' for plain
 * panning, 'Off' before the first gesture or without audio. Browsers cannot tell whether headphones are plugged in:
 * 'Headphones' names the sound path, not the hardware.
 */
export function audioMode(): 'Off' | Mode { return rig?.mode ?? 'Off' }

export function mute(value: boolean): void {
  muted = value
  if (value) { waiting = []; scooter(null) }
  if (!rig) return
  try {
    const { gain } = rig.master, now = rig.ctx.currentTime
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(gain.value, now)
    gain.linearRampToValueAtTime(value ? 0 : LEVEL, now + 0.015)
  } catch { /* A closed context is already silent */ }
}

// The listeners stay on: phones can put the context back to sleep at any time
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, wake, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => {
    if (!hidden()) { if (rig) wake() }
    else { waiting = []; putter?.end.disconnect(); putter = null; rig?.ctx.suspend().catch(() => {}) }
  })
}
