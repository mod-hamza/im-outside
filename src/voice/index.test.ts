import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { capture } from './index'
import { maxAudio } from '../radio/rules'

const track = { readyState: 'live', stop: vi.fn() }
const stream = { getTracks: () => [track], getAudioTracks: () => [track] }
const permit = vi.fn(async () => stream)
const upload = vi.fn(async (_url: string, _options: RequestInit) => Response.json({ text: ' Above you? ' }))
const status = vi.fn()
let controller: AbortController

class Recorder {
  static current: Recorder
  static isTypeSupported = vi.fn((_type: string) => true)
  state = 'inactive'
  mimeType: string
  ondataavailable?: (event: { data: Blob }) => void
  onstop?: () => void
  onerror?: () => void
  data = new Uint8Array([1, 2, 3])

  constructor(_stream: MediaStream, options: MediaRecorderOptions) {
    this.mimeType = options.mimeType!
    Recorder.current = this
  }

  start() { this.state = 'recording' }
  stop() {
    this.state = 'inactive'
    setTimeout(() => {
      this.ondataavailable?.({ data: new Blob([this.data], { type: this.mimeType }) })
      this.onstop?.()
    }, 10)
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  controller = new AbortController()
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: permit } })
  vi.stubGlobal('MediaRecorder', Recorder)
  vi.stubGlobal('fetch', upload)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.resetAllMocks()
  vi.useRealTimers()
})

const begin = () => capture(controller.signal, status)
const failed = { text: null, networkMs: 0 }
const advance = (ms = 0) => vi.advanceTimersByTimeAsync(ms)

test('finishes once, releases before upload and returns only the network time', async () => {
  upload.mockImplementationOnce(async () => {
    await new Promise(resolve => setTimeout(resolve, 120))
    return Response.json({ text: ' Above you? ' })
  })
  const clip = begin()
  await advance(700)
  expect(permit).toHaveBeenCalledWith({ audio: true })
  clip.stop()
  clip.stop()
  expect(track.stop).toHaveBeenCalledOnce()
  expect(upload).not.toHaveBeenCalled()
  await advance(150)
  expect(await clip.result).toEqual({ text: 'Above you?', networkMs: 120 })
  expect(status.mock.calls.flat()).toEqual(['permission', 'recording', 'sending'])
  expect(upload).toHaveBeenCalledOnce()
  const [url, options] = upload.mock.calls[0]
  expect(url).toBe('/api/hear')
  expect((options.body as FormData).get('audio')).toMatchObject({ name: 'call.webm', type: 'audio/webm;codecs=opus' })
  expect(vi.getTimerCount()).toBe(0)
})

test('stops at five seconds and falls back to MP4 when WebM is unavailable', async () => {
  Recorder.isTypeSupported.mockImplementation(type => type === 'audio/mp4')
  const clip = begin()
  await advance(4999)
  expect(track.stop).not.toHaveBeenCalled()
  await advance(1)
  expect(track.stop).toHaveBeenCalledOnce()
  await advance(10)
  expect((await clip.result).text).toBe('Above you?')
  const audio = (upload.mock.calls[0][1].body as FormData).get('audio')
  expect(audio).toMatchObject({ type: 'audio/mp4', name: 'call.mp4' })
})

test.each(['abort', 'stop', 'timeout'])('releases a late permission grant after %s', async reason => {
  let grant!: (value: typeof stream) => void
  permit.mockReturnValueOnce(new Promise(resolve => { grant = resolve }))
  const clip = begin()
  if (reason === 'abort') controller.abort()
  if (reason === 'stop') clip.stop()
  if (reason === 'timeout') await advance(10_000)
  expect(await clip.result).toEqual(failed)
  grant(stream)
  await advance()
  expect(track.stop).toHaveBeenCalledOnce()
  expect(status.mock.calls.flat()).toEqual(['permission'])
  expect(upload).not.toHaveBeenCalled()
})

test.each(['no recorder', 'no codec', 'insecure', 'Pages', 'cancelled'])('skips permission for %s', async reason => {
  if (reason === 'no recorder') vi.stubGlobal('MediaRecorder', undefined)
  if (reason === 'no codec') Recorder.isTypeSupported.mockReturnValue(false)
  if (reason === 'insecure') vi.stubGlobal('isSecureContext', false)
  if (reason === 'Pages') vi.stubGlobal('location', { hostname: 'example.github.io' })
  if (reason === 'cancelled') controller.abort()
  expect(await begin().result).toEqual(failed)
  expect(permit).not.toHaveBeenCalled()
  expect(upload).not.toHaveBeenCalled()
})

test('permission denial returns to typing without sending audio', async () => {
  permit.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'))
  expect(await begin().result).toEqual(failed)
  expect(upload).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})

test.each(['cancel', 'error', 'interrupt', 'empty', 'large', 'hung', 'cancel during flush'])(
  '%s discards the clip, including any late stop event', async reason => {
    const clip = begin()
    await advance()
    const recorder = Recorder.current
    switch (reason) {
      case 'cancel': controller.abort(); break
      case 'error': recorder.onerror?.(); break
      case 'interrupt': recorder.stop(); break
      case 'empty': recorder.data = new Uint8Array(0); clip.stop(); break
      case 'large': recorder.data = new Uint8Array(maxAudio + 1); clip.stop(); break
      case 'hung': recorder.onstop = undefined; clip.stop(); break
      case 'cancel during flush': clip.stop(); controller.abort(); break
    }
    await advance(6000)
    expect(await clip.result).toEqual(failed)
    expect(track.stop).toHaveBeenCalledOnce()
    expect(upload).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  },
)

test('aborting during transcription suppresses a late result', async () => {
  let reply!: (value: Response) => void
  upload.mockReturnValueOnce(new Promise(resolve => { reply = resolve }))
  const clip = begin()
  await advance()
  clip.stop()
  await advance(60)
  controller.abort()
  expect(upload.mock.calls[0][1].signal?.aborted).toBe(true)
  expect(await clip.result).toEqual({ text: null, networkMs: 50 })
  reply(Response.json({ text: 'Late' }))
  await advance()
  expect(vi.getTimerCount()).toBe(0)
})
